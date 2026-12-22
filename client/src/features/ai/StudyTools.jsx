import { useState, useEffect, useRef } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "../../api/axios"
import TTSControls from "../../components/common/TTSControls"
import AdaptiveRevision from "../../components/ai/AdaptiveRevision"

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

  // Quiz taking state
  const [quizMode, setQuizMode] = useState("config") // config | taking | review
  const [selectedQuizId, setSelectedQuizId] = useState(null)
  const [userAnswers, setUserAnswers] = useState({})
  const [timeElapsed, setTimeElapsed] = useState(0)
  const [weakTopics, setWeakTopics] = useState([])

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

  // Quiz attempts query
  const attemptsQuery = useQuery({
    queryKey: ["quiz-attempts", selectedQuizId],
    enabled: Boolean(selectedQuizId),
    queryFn: async () =>
      (await api.get(`/quizzes/${selectedQuizId}/attempts`)).data.attempts,
  })

  // Adaptive revision query
  const adaptiveQuery = useQuery({
    queryKey: ["adaptive-revision", resourceId],
    enabled: Boolean(resourceId) && quizMode === "review",
    queryFn: async () => (await api.get(`/ai/resources/${resourceId}/adaptive-revision`)).data,
    onSuccess: (data) => {
      if (data.weakTopics) setWeakTopics(data.weakTopics)
    },
  })

  // Submit quiz attempt mutation
  const submitAttempt = useMutation({
    mutationFn: async (answers) => {
      const payload = {
        answers: answers.map((answer, idx) => ({ questionIndex: idx, answer })),
        timeSpentSeconds: timeElapsed,
      }
      return (await api.post(`/quizzes/${selectedQuizId}/attempts`, payload)).data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["quiz-attempts", selectedQuizId] })
      setQuizMode("review")
      setSelectedQuizId(data.attempt._id) // Switch to the attempt ID for review
    },
    onError: (err) =>
      setError(err.response?.data?.message || "Failed to submit quiz. Please try again."),
  })

  // Timer effect
  const timerIntervalRef = useRef(null)

  useEffect(() => {
    if (quizMode === "taking") {
      const interval = setInterval(() => setTimeElapsed((t) => t + 1), 1000)
      timerIntervalRef.current = interval
      return () => clearInterval(interval)
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }
  }, [quizMode])

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  const startQuiz = (quiz) => {
    setSelectedQuizId(quiz._id)
    setQuizMode("taking")
    setUserAnswers({})
    setTimeElapsed(0)
    setError("")
  }

  const handleAnswerChange = (questionIndex, answer) => {
    setUserAnswers((prev) => ({ ...prev, [questionIndex]: answer }))
  }

  const handleSubmitQuiz = () => {
    const answers = latestQuiz.questions.map((_, i) => userAnswers[i] || "")
    if (answers.some((a) => !a.trim())) {
      setError("Please answer all questions before submitting")
      return
    }
    submitAttempt.mutate(answers)
  }

  const handleRetakeQuiz = () => {
    setQuizMode("taking")
    setUserAnswers({})
    setTimeElapsed(0)
    setError("")
  }

  const handleViewAttempt = async (attemptId) => {
    const res = await api.get(`/quizzes/attempts/${attemptId}`)
    const attempt = res.data.attempt
    // Populate userAnswers from attempt for review mode
    const answers = {}
    attempt.answers.forEach((a) => {
      answers[a.questionIndex] = a.userAnswer
    })
    setUserAnswers(answers)
    setSelectedQuizId(attemptId)
    setQuizMode("review")
  }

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
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-gray-500">{latestContent.title}</div>
                  <TTSControls text={latestContent.content.summary} compact />
                </div>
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
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{latestContent.title}</h3>
                  <TTSControls
                    text={latestContent.content.sections
                      ?.map((s) => `${s.heading}. ${s.points?.join(". ")}`)
                      .join(" ")}
                    compact
                  />
                </div>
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
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">
                    {latestContent.content.cards.length} cards
                  </span>
                  <TTSControls
                    text={latestContent.content.cards
                      .map((c) => `Question: ${c.front}. Answer: ${c.back}`)
                      .join(" ")}
                    compact
                  />
                </div>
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
              </div>
            ) : (
              <p className="text-sm text-gray-500">No flashcards generated yet.</p>
            )}
          </div>
        )}

        {tab === "quiz" && (
          <div className="space-y-4">
            {/* Config Mode - Generate Quiz */}
            {quizMode === "config" && (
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
                  <div className="space-y-5 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{latestQuiz.title}</h3>
                      <div className="flex items-center gap-2">
                        <TTSControls
                          text={latestQuiz.questions
                            ?.map((q) => `${q.question} ${q.options?.join(" ")} ${q.explanation || ""}`)
                            .join(" ")}
                          compact
                        />
                        <button
                          onClick={() => setShowAnswers(!showAnswers)}
                          className="text-sm text-blue-600 hover:underline"
                        >
                          {showAnswers ? "Hide answers" : "Show answers"}
                        </button>
                      </div>
                    </div>
                    <div className="text-sm text-gray-600">
                      {latestQuiz.questions.length} questions · {latestQuiz.difficulty} · {latestQuiz.questions[0]?.type || "mixed"}
                    </div>
                    <button
                      onClick={() => startQuiz(latestQuiz)}
                      className="px-4 py-2 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                    >
                      Start Quiz
                    </button>
                    {showAnswers && (
                      <div className="space-y-3">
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
                                      opt === q.correctAnswer ? "text-green-700 font-medium" : ""
                                    }
                                  >
                                    {opt}
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="mt-3 pt-3 border-t text-sm">
                              <div className="text-green-700 font-medium">Answer: {q.correctAnswer}</div>
                              {q.explanation && <p className="text-gray-600 mt-1">{q.explanation}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No quiz generated yet. Generate one to get started.</p>
                )}
              </div>
            )}

            {/* Taking Mode - Answer Questions */}
            {quizMode === "taking" && latestQuiz && (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-blue-50 p-3 rounded-lg">
                  <h3 className="font-semibold">{latestQuiz.title}</h3>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="font-mono text-blue-800 bg-white px-2 py-1 rounded">
                      {formatTime(timeElapsed)}
                    </span>
                    <span className="text-gray-600">
                      Question {Object.keys(userAnswers).length + 1} of {latestQuiz.questions.length}
                    </span>
                  </div>
                </div>

                {latestQuiz.questions.map((q, idx) => (
                  <div key={idx} className="border rounded-lg p-4 bg-white">
                    <div className="text-xs uppercase text-gray-400 mb-1">
                      Q{idx + 1} · {q.type}
                    </div>
                    <div className="font-medium text-sm mb-3">{q.question}</div>
                    {q.options?.length > 0 ? (
                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => (
                          <label
                            key={oIdx}
                            className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                              userAnswers[idx] === opt
                                ? "border-blue-500 bg-blue-50"
                                : "border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${idx}`}
                              value={opt}
                              checked={userAnswers[idx] === opt}
                              onChange={() => handleAnswerChange(idx, opt)}
                              className="text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-800">{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={userAnswers[idx] || ""}
                        onChange={(e) => handleAnswerChange(idx, e.target.value)}
                        placeholder="Type your answer..."
                        className="w-full border rounded px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    )}
                  </div>
                ))}

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <button
                    onClick={() => {
                      setQuizMode("config")
                      setSelectedQuizId(null)
                    }}
                    className="px-4 py-2 border rounded text-sm hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmitQuiz}
                    disabled={submitAttempt.isPending}
                    className="px-4 py-2 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50"
                  >
                    {submitAttempt.isPending ? "Submitting..." : "Submit Quiz"}
                  </button>
                </div>
              </div>
            )}

            {/* Review Mode - Show Results */}
            {(quizMode === "review" && (selectedQuizId || attemptsQuery.data?.length)) && (
              <div className="space-y-4">
                {attemptsQuery.isLoading ? (
                  <div className="text-center py-8 text-gray-500">Loading results...</div>
                ) : attemptsQuery.data?.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Quiz Attempts</h3>
                      <button
                        onClick={() => setQuizMode("config")}
                        className="text-sm text-blue-600 hover:underline"
                      >
                        ← New Quiz
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {attemptsQuery.data.map((attempt) => (
                        <button
                          key={attempt._id}
                          onClick={() => handleViewAttempt(attempt._id)}
                          className={`p-4 rounded-lg border text-left transition-colors ${
                            selectedQuizId === attempt._id
                              ? "border-blue-500 bg-blue-50"
                              : "border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-gray-500">
                              {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                            <span
                              className={`text-lg font-bold ${
                                attempt.score >= 70 ? "text-green-600" : attempt.score >= 40 ? "text-yellow-600" : "text-red-600"
                              }`}
                            >
                              {attempt.score}%
                            </span>
                          </div>
                          <div className="text-xs text-gray-600">
                            {attempt.correctCount}/{attempt.totalQuestions} correct · {formatTime(attempt.timeSpentSeconds)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No attempts yet.</p>
                )}

                {/* Detailed attempt review */}
                {selectedQuizId && attemptsQuery.data?.find((a) => a._id === selectedQuizId) && (
                  <div className="border-t pt-4">
                    {(() => {
                      const attempt = attemptsQuery.data.find((a) => a._id === selectedQuizId)
                      return (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold">Attempt Review</h3>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xl font-bold ${
                                  attempt.score >= 70 ? "text-green-600" : attempt.score >= 40 ? "text-yellow-600" : "text-red-600"
                                }`}
                              >
                                {attempt.score}%
                              </span>
                              <button
                                onClick={handleRetakeQuiz}
                                className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                              >
                                Retake
                              </button>
                            </div>
                          </div>
                          <div className="text-sm text-gray-600">
                            {attempt.correctCount}/{attempt.totalQuestions} correct · {formatTime(attempt.timeSpentSeconds)} · {new Date(attempt.completedAt).toLocaleString()}
                          </div>
                          {attempt.answers.map((a, idx) => (
                            <div key={idx} className="border rounded-lg p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs uppercase text-gray-400">Q{idx + 1}</span>
                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                  a.isCorrect ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                                }`}>
                                  {a.isCorrect ? "Correct" : "Incorrect"}
                                </span>
                              </div>
                              <div className="font-medium text-sm mb-2">{a.question}</div>
                              <div className="text-sm text-gray-700 mb-1">
                                <span className="font-medium">Your answer:</span> {a.userAnswer || "(no answer)"}
                              </div>
                              {!a.isCorrect && (
                                <div className="text-sm text-green-700 mb-1">
                                  <span className="font-medium">Correct answer:</span> {a.correctAnswer}
                                </div>
                              )}
                              {a.explanation && (
                                <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded mt-2">
                                  <span className="font-medium">Explanation:</span> {a.explanation}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )
                    })()}
                  </div>
                )}

                {/* Adaptive Revision Recommendations */}
                {adaptiveQuery.data && (
                  <div className="border-t pt-4">
                    <AdaptiveRevision resourceId={resourceId} weakTopics={weakTopics} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

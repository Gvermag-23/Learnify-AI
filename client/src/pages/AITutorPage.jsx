import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "../api/axios"
import TTSControls from "../components/common/TTSControls"

export default function AITutorPage() {
  const queryClient = useQueryClient()
  const [conversationId, setConversationId] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [question, setQuestion] = useState("")
  const [beginnerFriendly, setBeginnerFriendly] = useState(false)
  const [error, setError] = useState("")

  const resourcesQuery = useQuery({
    queryKey: ["resources", "all"],
    queryFn: async () => (await api.get("/resources")).data.resources,
  })

  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.get("/conversations")).data.conversations,
  })

  const conversationQuery = useQuery({
    queryKey: ["conversation", conversationId],
    enabled: Boolean(conversationId),
    queryFn: async () => (await api.get(`/conversations/${conversationId}`)).data.conversation,
  })

  const readyResources = (resourcesQuery.data || []).filter((r) => r.status === "ready")

  const chatMutation = useMutation({
    mutationFn: async () => {
      setError("")
      return (
        await api.post("/chat", {
          conversationId: conversationId || undefined,
          question,
          resourceIds: selectedIds,
          beginnerFriendly,
        })
      ).data
    },
    onSuccess: (data) => {
      setConversationId(data.conversation._id)
      setQuestion("")
      queryClient.invalidateQueries({ queryKey: ["conversations"] })
      queryClient.invalidateQueries({ queryKey: ["conversation", data.conversation._id] })
    },
    onError: (err) => setError(err.response?.data?.message || "Chat failed"),
  })

  const renameMutation = useMutation({
    mutationFn: async ({ id, title }) => api.patch(`/conversations/${id}`, { title }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["conversations"] }),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id) => api.delete(`/conversations/${id}`),
    onSuccess: (_data, id) => {
      if (conversationId === id) setConversationId(null)
      queryClient.invalidateQueries({ queryKey: ["conversations"] })
    },
  })

  const toggleResource = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const messages = conversationQuery.data?.messages || []

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">AI Tutor</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <aside className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-sm">Study resources</h2>
              <button
                onClick={() => setSelectedIds([])}
                className="text-xs text-blue-600 hover:underline"
              >
                All
              </button>
            </div>
            {readyResources.length === 0 ? (
              <p className="text-xs text-gray-500">Upload or add text resources first.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {readyResources.map((r) => (
                  <label key={r._id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r._id)}
                      onChange={() => toggleResource(r._id)}
                    />
                    <span className="truncate" title={r.title}>
                      {r.title}
                    </span>
                  </label>
                ))}
              </div>
            )}
            <p className="text-xs text-gray-400 mt-2">
              {selectedIds.length === 0
                ? "No selection = search all your ready resources"
                : `${selectedIds.length} resource(s) selected`}
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-sm">Conversations</h2>
              <button
                onClick={() => setConversationId(null)}
                className="text-xs text-blue-600 hover:underline"
              >
                + New
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(conversationsQuery.data || []).map((c) => (
                <div
                  key={c._id}
                  className={`p-2 rounded border text-sm flex justify-between items-start gap-2 ${
                    conversationId === c._id ? "border-blue-500 bg-blue-50" : "border-gray-200"
                  }`}
                >
                  <button
                    onClick={() => setConversationId(c._id)}
                    className="text-left truncate flex-1"
                    title={c.title}
                  >
                    {c.title}
                  </button>
                  <div className="flex gap-2 text-xs shrink-0">
                    <button
                      onClick={() => {
                        const title = window.prompt("Rename conversation", c.title)
                        if (title?.trim()) renameMutation.mutate({ id: c._id, title: title.trim() })
                      }}
                      className="text-gray-500 hover:text-blue-600"
                    >
                      Rename
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(c._id)}
                      className="text-red-600 hover:underline"
                    >
                      Del
                    </button>
                  </div>
                </div>
              ))}
              {conversationsQuery.isLoading && (
                <p className="text-xs text-gray-500">Loading...</p>
              )}
            </div>
          </div>
        </aside>

        <section className="lg:col-span-3 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col min-h-[600px]">
          <div className="flex-1 p-6 space-y-4 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-gray-500 text-sm">
                Ask a question about your study material. Answers include source file and page references.
              </p>
            ) : (
              messages.map((m, idx) => (
                <div key={idx} className={m.role === "user" ? "text-right" : "text-left"}>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`inline-block max-w-[90%] p-3 rounded-lg text-sm text-left whitespace-pre-wrap ${
                        m.role === "user" ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {m.content}
                    </div>
                    {m.role === "assistant" && (
                      <TTSControls text={m.content} compact />
                    )}
                  </div>
                  {m.role === "assistant" && m.sources?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.sources.map((s, sIdx) => (
                        <span
                          key={sIdx}
                          className="text-xs bg-blue-50 border border-blue-200 text-blue-800 px-2 py-1 rounded"
                          title={s.excerpt}
                        >
                          {s.title} · p.{s.page}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {chatMutation.isPending && (
              <p className="text-sm text-gray-500">Searching your resources...</p>
            )}
          </div>

          <div className="border-t p-4">
            <div className="flex gap-3">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && question.trim() && !chatMutation.isPending) {
                    chatMutation.mutate()
                  }
                }}
                placeholder="Ask a question about your resources..."
                className="flex-1 border rounded px-3 py-2 text-sm"
              />
              <button
                onClick={() => chatMutation.mutate()}
                disabled={!question.trim() || chatMutation.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                Ask
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-600 mt-2">
              <input
                type="checkbox"
                checked={beginnerFriendly}
                onChange={(e) => setBeginnerFriendly(e.target.checked)}
              />
              Beginner-friendly explanation
            </label>
          </div>
        </section>
      </div>
    </div>
  )
}

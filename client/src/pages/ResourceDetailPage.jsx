import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "../api/axios"
import StudyTools from "../features/ai/StudyTools"
import TTSControls from "../components/common/TTSControls"

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1"

export default function ResourceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: resource, isLoading, error } = useQuery({
    queryKey: ["resource", id],
    queryFn: async () => (await api.get(`/resources/${id}`)).data.resource,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === "queued" || status === "processing" ? 2000 : false
    },
  })

  const deleteResource = useMutation({
    mutationFn: async () => api.delete(`/resources/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["resources"] })
      navigate("/library")
    },
  })

  if (isLoading) return <div className="p-6">Loading resource...</div>
  if (error) {
    return (
      <div className="p-6">
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded">
          {error.response?.data?.message || "Failed to load resource"}
        </div>
        <Link to="/library" className="text-blue-600 hover:underline mt-4 inline-block">
          ← Back to Library
        </Link>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <Link to="/library" className="text-sm text-blue-600 hover:underline">
            ← Back to Library
          </Link>
          <h1 className="text-2xl font-bold mt-1">{resource.title}</h1>
          <p className="text-gray-600 text-sm">
            {resource.type.toUpperCase()} · Status: {resource.status}
            {resource.pageCount > 0 ? ` · ${resource.pageCount} pages` : ""}
          </p>
        </div>
        <button
          onClick={() => deleteResource.mutate()}
          className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Delete
        </button>
      </div>

      {resource.errorMessage && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded">
          {resource.errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="font-semibold mb-3">Original file</h2>
          {resource.storageKey ? (
            resource.type === "pdf" ? (
              <iframe
                title="PDF preview"
                src={`${API_BASE}/resources/${resource._id}/file`}
                className="w-full h-[600px] border rounded"
              />
            ) : (
              <a
                href={`${API_BASE}/resources/${resource._id}/file`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline"
              >
                Open {resource.originalFileName || resource.title}
              </a>
            )
          ) : (
            <p className="text-gray-500">Text-only resource (no uploaded file).</p>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Extracted text</h2>
            {resource.extractedText && <TTSControls text={resource.extractedText} compact />}
          </div>
          {resource.extractedText ? (
            <pre className="whitespace-pre-wrap text-sm text-gray-700 font-sans max-h-[600px] overflow-y-auto">
              {resource.extractedText}
            </pre>
          ) : (
            <p className="text-gray-500">
              {resource.status === "ready" ? "No text extracted." : "Processing..."}
            </p>
          )}
        </div>
      </div>

      {resource.status === "ready" && <StudyTools resourceId={resource._id} />}
    </div>
  )
}

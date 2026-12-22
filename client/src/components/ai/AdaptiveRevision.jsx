import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import api from "../../api/axios"
import { AlertTriangle, BookOpen, Layers, HelpCircle, Volume2, ArrowRight, CheckCircle } from "lucide-react"

const PRIORITY_STYLES = {
  high: "border-red-200 bg-red-50",
  medium: "border-yellow-200 bg-yellow-50",
  low: "border-blue-200 bg-blue-50",
}

const PRIORITY_LABELS = {
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
}

const TYPE_ICONS = {
  reread: BookOpen,
  flashcards: Layers,
  quiz: HelpCircle,
  audio: Volume2,
}

const TYPE_LABELS = {
  reread: "Re-read Sections",
  flashcards: "Review Flashcards",
  quiz: "Generate Targeted Quiz",
  audio: "Listen to Summary",
}

export default function AdaptiveRevision({ resourceId, weakTopics = [] }) {
  const navigate = useNavigate()

  const { data, isLoading, error } = useQuery({
    queryKey: ["adaptive-revision", resourceId],
    enabled: Boolean(resourceId),
    queryFn: async () => (await api.get(`/ai/resources/${resourceId}/adaptive-revision`)).data,
  })

  const recommendations = data?.recommendations || []
  const message = data?.message

  const handleAction = (action) => {
    if (action?.route) {
      navigate(action.route)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 text-center text-gray-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
        <p className="text-sm">Analyzing your performance...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
        Unable to load recommendations. Please try again later.
      </div>
    )
  }

  if (!recommendations.length && message) {
    return (
      <div className="p-6 text-center">
        <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
        <h3 className="font-semibold text-gray-900 mb-1">Great job!</h3>
        <p className="text-gray-600 text-sm">{message}</p>
      </div>
    )
  }

  if (!recommendations.length) {
    return (
      <div className="p-6 text-center text-gray-500">
        <p className="text-sm">No recommendations available yet.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-600" />
        <h3 className="text-lg font-semibold text-gray-900">Adaptive Revision</h3>
        <span className="ml-auto text-xs text-gray-500">
          Based on {weakTopics.length ? weakTopics.length + " weak topics" : "your quiz performance"}
        </span>
      </div>

      {weakTopics.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {weakTopics.map((topic) => (
            <span
              key={topic}
              className="px-2 py-0.5 text-xs bg-amber-100 text-amber-800 rounded-full"
            >
              {topic}
            </span>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {recommendations.map((rec, idx) => {
          const Icon = TYPE_ICONS[rec.type] || HelpCircle
          const priorityStyle = PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.low
          const priorityLabel = PRIORITY_LABELS[rec.priority] || "Low Priority"

          return (
            <div
              key={`${rec.type}-${idx}`}
              className={`p-4 rounded-lg border flex items-start gap-3 ${priorityStyle}`}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-white border flex items-center justify-center">
                <Icon className="w-5 h-5 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-gray-900">{TYPE_LABELS[rec.type]}</span>
                  <span className="px-1.5 py-0.5 text-xs bg-white/70 rounded text-gray-600">
                    {priorityLabel}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-3">{rec.description}</p>
                {rec.action && (
                  <button
                    onClick={() => handleAction(rec.action)}
                    className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
                  >
                    {rec.action.label}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
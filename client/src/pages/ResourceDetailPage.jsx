import { useParams } from "react-router-dom"

export default function ResourceDetailPage() {
  const { id } = useParams()
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Resource #{id}</h1>
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <p className="text-gray-600">Resource detail view coming soon.</p>
      </div>
    </div>
  )
}

import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "../api/axios"
import { useAuth } from "../features/auth/useAuth"

const STATUS_STYLES = {
  ready: "bg-green-100 text-green-700",
  queued: "bg-yellow-100 text-yellow-700",
  processing: "bg-blue-100 text-blue-700",
  failed: "bg-red-100 text-red-700",
}

export default function LibraryPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [selectedFolder, setSelectedFolder] = useState("")
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [newFolderName, setNewFolderName] = useState("")
  const [showTextForm, setShowTextForm] = useState(false)
  const [textTitle, setTextTitle] = useState("")
  const [textContent, setTextContent] = useState("")

  const foldersQuery = useQuery({
    queryKey: ["folders"],
    queryFn: async () => (await api.get("/folders")).data.folders,
  })

  const resourcesQuery = useQuery({
    queryKey: ["resources", selectedFolder],
    queryFn: async () => {
      const params = selectedFolder ? { folderId: selectedFolder } : {}
      return (await api.get("/resources", { params })).data.resources
    },
    refetchInterval: (query) => {
      const items = query.state.data || []
      return items.some((r) => r.status === "queued" || r.status === "processing")
        ? 2000
        : false
    },
  })

  const resources = resourcesQuery.data || []
  const folders = foldersQuery.data || []

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["resources"] })
    queryClient.invalidateQueries({ queryKey: ["folders"] })
  }

  const createFolder = useMutation({
    mutationFn: async (name) => (await api.post("/folders", { name })).data.folder,
    onSuccess: (folder) => {
      setNewFolderName("")
      queryClient.invalidateQueries({ queryKey: ["folders"] })
      setSelectedFolder(folder._id)
    },
    onError: (err) => setError(err.response?.data?.message || "Failed to create folder"),
  })

  const deleteResource = useMutation({
    mutationFn: async (id) => api.delete(`/resources/${id}`),
    onSuccess: invalidate,
    onError: (err) => setError(err.response?.data?.message || "Failed to delete resource"),
  })

  const createTextResource = useMutation({
    mutationFn: async (payload) => api.post("/resources/text", payload),
    onSuccess: () => {
      setTextTitle("")
      setTextContent("")
      setShowTextForm(false)
      invalidate()
    },
    onError: (err) => setError(err.response?.data?.message || "Failed to save text"),
  })

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError("")
    setUploading(true)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append("file", file)
    if (selectedFolder) formData.append("folderId", selectedFolder)

    try {
      await api.post("/resources/upload", formData, {
        onUploadProgress: (event) => {
          if (event.total) {
            setUploadProgress(Math.round((event.loaded * 100) / event.total))
          }
        },
      })
      invalidate()
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed")
    } finally {
      setUploading(false)
      setUploadProgress(0)
      e.target.value = ""
    }
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Library</h1>
          <p className="text-gray-600">Manage your study materials</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTextForm(!showTextForm)}
            className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
          >
            {showTextForm ? "Cancel" : "+ Add Text"}
          </button>
          <label className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer">
            {uploading ? `Uploading ${uploadProgress}%` : "Upload PDF / TXT"}
            <input
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded">
          {error}
        </div>
      )}

      {showTextForm && (
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm mb-6 space-y-3">
          <h2 className="font-semibold">New text resource</h2>
          <input
            type="text"
            placeholder="Title"
            value={textTitle}
            onChange={(e) => setTextTitle(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
          <textarea
            placeholder="Paste your notes here..."
            rows={5}
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
          <button
            onClick={() =>
              createTextResource.mutate({
                title: textTitle,
                content: textContent,
                folderId: selectedFolder || null,
              })
            }
            disabled={!textTitle.trim() || !textContent.trim() || createTextResource.isPending}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            Save Text
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <select
          value={selectedFolder}
          onChange={(e) => setSelectedFolder(e.target.value)}
          className="border rounded px-3 py-2 bg-white text-sm"
        >
          <option value="">All folders</option>
          {folders.map((f) => (
            <option key={f._id} value={f._id}>
              {f.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="New folder name"
          value={newFolderName}
          onChange={(e) => setNewFolderName(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
        />
        <button
          onClick={() => newFolderName.trim() && createFolder.mutate(newFolderName.trim())}
          disabled={!newFolderName.trim() || createFolder.isPending}
          className="px-3 py-2 border rounded text-sm hover:bg-gray-50 disabled:opacity-50"
        >
          Create Folder
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="p-4 text-left text-sm font-medium">Title</th>
              <th className="p-4 text-left text-sm font-medium">Type</th>
              <th className="p-4 text-left text-sm font-medium">Pages</th>
              <th className="p-4 text-left text-sm font-medium">Status</th>
              <th className="p-4 text-right text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {resourcesQuery.isLoading ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-500">
                  Loading resources...
                </td>
              </tr>
            ) : resources.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-gray-500">
                  No resources yet. Upload a PDF or add text to get started.
                </td>
              </tr>
            ) : (
              resources.map((r) => (
                <tr key={r._id} className="border-b last:border-0">
                  <td className="p-4">
                    <Link to={`/resources/${r._id}`} className="font-medium text-blue-600 hover:underline">
                      {r.title}
                    </Link>
                    {r.errorMessage && (
                      <div className="text-xs text-red-600 mt-1">{r.errorMessage}</div>
                    )}
                  </td>
                  <td className="p-4 text-sm text-gray-500 uppercase">{r.type}</td>
                  <td className="p-4 text-sm text-gray-500">{r.pageCount || "—"}</td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${STATUS_STYLES[r.status] || "bg-gray-100 text-gray-700"}`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => deleteResource.mutate(r._id)}
                      className="text-sm text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {user && (
        <p className="text-sm text-gray-500 mt-4">Logged in as {user.email}</p>
      )}
    </div>
  )
}

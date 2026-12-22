import { useTextToSpeech } from "../../hooks/useTextToSpeech"
import { Mic, MicOff, Volume2, VolumeX, SkipBack } from "lucide-react"

/**
 * Reusable TTS control bar component.
 * Pass `text` to speak, and optional `onEnd` callback.
 */
export default function TTSControls({
  text,
  className = "",
  showVoiceSelect = true,
  showRateControl = true,
  compact = false,
}) {
  const {
    speaking,
    paused,
    supported,
    voices,
    selectedVoice,
    rate,
    volume,
    speak,
    stop,
    pause,
    resume,
    setSelectedVoice,
    setRate,
    setVolume,
  } = useTextToSpeech()

  const isActive = speaking || paused

  if (!supported) {
    return (
      <div className={`text-xs text-gray-400 italic ${className}`}>
        Text-to-speech not supported in this browser.
      </div>
    )
  }

  if (!text?.trim()) {
    return null
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200 ${className}`}
      role="group"
      aria-label="Text-to-speech controls"
    >
      {!compact && (
        <>
          {showVoiceSelect && voices.length > 1 && (
            <select
              value={selectedVoice?.name || ""}
              onChange={(e) => {
                const voice = voices.find((v) => v.name === e.target.value)
                if (voice) setSelectedVoice(voice)
              }}
              className="text-xs border rounded px-2 py-1 bg-white max-w-[180px]"
              aria-label="Select voice"
            >
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}

          {showRateControl && (
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <span title="Speech rate">🗣️</span>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-24 accent-blue-600"
                aria-label="Speech rate"
              />
              <span className="w-8 text-right">{rate.toFixed(1)}x</span>
            </div>
          )}
        </>
      )}

      <div className="flex items-center gap-1 ml-auto">
        <button
          onClick={speaking && !paused ? pause : resume}
          disabled={!isActive}
          className="p-2 rounded bg-white border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-label={speaking && !paused ? "Pause" : "Resume"}
          title={speaking && !paused ? "Pause" : "Resume"}
        >
          {speaking && !paused ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <button
          onClick={() => speak(text)}
          disabled={speaking && !paused}
          className="p-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-label="Replay from start"
          title="Replay from start"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={stop}
          disabled={!isActive}
          className="p-2 rounded bg-white border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-label="Stop"
          title="Stop"
        >
          <VolumeX className="w-4 h-4" />
        </button>

        {!compact && (
          <div className="flex items-center gap-1 text-xs text-gray-600 ml-1">
            <Volume2 className="w-3 h-3" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 accent-blue-600"
              aria-label="Volume"
            />
          </div>
        )}
      </div>

      {compact && isActive && (
        <span className="text-xs text-blue-600 font-medium animate-pulse">Playing...</span>
      )}
    </div>
  )
}
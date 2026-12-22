import { useState, useCallback, useRef, useEffect } from "react"

/**
 * Custom hook for browser Web Speech API text-to-speech.
 * Provides play, pause, resume, stop, voice selection, and rate control.
 */
export function useTextToSpeech() {
  const [speaking, setSpeaking] = useState(false)
  const [paused, setPaused] = useState(false)
  const [supported, setSupported] = useState(false)
  const [voices, setVoices] = useState([])
  const [selectedVoice, setSelectedVoice] = useState(null)
  const [rate, setRate] = useState(1)
  const [pitch, setPitch] = useState(1)
  const [volume, setVolume] = useState(1)

  const utteranceRef = useRef(null)
  const synthRef = useRef(null)

  // Initialize speech synthesis
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return
    }
    setSupported(true)
    synthRef.current = window.speechSynthesis

      // Load voices (may be async)
      const loadVoices = () => {
        const availableVoices = window.speechSynthesis.getVoices()
        if (availableVoices.length > 0) {
          setVoices(availableVoices)
          // Prefer a natural-sounding English voice
          const preferred = availableVoices.find(
            (v) => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Microsoft") || v.name.includes("Natural"))
          ) || availableVoices.find((v) => v.lang.startsWith("en")) || availableVoices[0]
          setSelectedVoice(preferred)
        }
      }

      loadVoices()
      window.speechSynthesis.onvoiceschanged = loadVoices

      return () => {
        window.speechSynthesis.onvoiceschanged = null
        if (synthRef.current) {
          synthRef.current.cancel()
        }
      }
  }, [])

  const speak = useCallback(
    (text, options = {}) => {
      if (!supported || !text?.trim()) return

      const synth = synthRef.current
      if (!synth) return

      // Cancel any ongoing speech
      synth.cancel()

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = options.voice || selectedVoice
      utterance.rate = options.rate ?? rate
      utterance.pitch = options.pitch ?? pitch
      utterance.volume = options.volume ?? volume

      utterance.onstart = () => {
        setSpeaking(true)
        setPaused(false)
      }

      utterance.onend = () => {
        setSpeaking(false)
        setPaused(false)
        utteranceRef.current = null
      }

      utterance.onerror = (event) => {
        if (event.error !== "interrupted") {
          console.error("TTS error:", event.error)
        }
        setSpeaking(false)
        setPaused(false)
        utteranceRef.current = null
      }

      utterance.onpause = () => setPaused(true)
      utterance.onresume = () => setPaused(false)

      utteranceRef.current = utterance
      synth.speak(utterance)
    },
    [supported, selectedVoice, rate, pitch, volume]
  )

  const stop = useCallback(() => {
    const synth = synthRef.current
    if (synth) {
      synth.cancel()
      setSpeaking(false)
      setPaused(false)
      utteranceRef.current = null
    }
  }, [])

  const pause = useCallback(() => {
    const synth = synthRef.current
    if (synth && speaking && !paused) {
      synth.pause()
    }
  }, [speaking, paused])

  const resume = useCallback(() => {
    const synth = synthRef.current
    if (synth && paused) {
      synth.resume()
    }
  }, [paused])

  const toggle = useCallback(() => {
    if (speaking && !paused) {
      pause()
    } else if (paused) {
      resume()
    }
  }, [speaking, paused, pause, resume])

  return {
    // State
    speaking,
    paused,
    supported,
    voices,
    selectedVoice,
    rate,
    pitch,
    volume,

    // Actions
    speak,
    stop,
    pause,
    resume,
    toggle,
    setSelectedVoice,
    setRate,
    setPitch,
    setVolume,
  }
}
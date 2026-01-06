'use client'

import { useEffect, useState } from 'react'
import { spiritClient, SpiritEvent as RealtimeEvent } from '@/lib/spiritRealtime'
import { spiritSSEClient } from '@/lib/spiritSSE'
import { useSpiritStore, convertRealtimeEvent } from '@/store/spiritStore'

export function useSpiritConnection() {
  const [isConnected, setIsConnected] = useState(false)
  const setEvent = useSpiritStore((s) => s.setEvent)
  const setDormant = useSpiritStore((s) => s.setDormant)
  const setEmotion = useSpiritStore((s) => s.setEmotion)

  useEffect(() => {
    const unsubscribe = spiritClient.subscribe((rawEvent: RealtimeEvent) => {
      const event = convertRealtimeEvent(rawEvent)
      setEvent(event)
    })

    const unsubscribeEmotion = spiritSSEClient.onEmotionChange((emotionEvent) => {
      setEmotion(emotionEvent.emotion, emotionEvent.visual)
    })

    const statusCheck = setInterval(() => {
      const connected = spiritClient.isConnected()
      setIsConnected(connected)
      if (!connected) {
        setDormant()
      }
    }, 2000)

    const heartbeatCheck = setInterval(() => {
      useSpiritStore.getState().checkHeartbeat()
    }, 5000)

    return () => {
      unsubscribe()
      unsubscribeEmotion()
      clearInterval(statusCheck)
      clearInterval(heartbeatCheck)
    }
  }, [setEvent, setDormant, setEmotion])

  return { isConnected }
}

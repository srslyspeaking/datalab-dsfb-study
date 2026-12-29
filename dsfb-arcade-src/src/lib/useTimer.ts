import { useEffect, useRef, useState } from 'react'
// Countdown in tenths of a second; returns [left, setLeft]. Calls onEnd once when it reaches 0.
export function useCountdown(seconds: number, running: boolean, onEnd: () => void, onSecond?: (s: number) => void, resume?:number) {
  const [left, setLeft] = useState(resume??seconds * 10)
  const end = useRef(onEnd); end.current = onEnd
  const sec = useRef(onSecond); sec.current = onSecond
  const previous=useRef(seconds)
  useEffect(()=>{if(previous.current!==seconds)setLeft(seconds*10);previous.current=seconds},[seconds])
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setLeft(l => {
      const n = l - 1
      if (n % 10 === 0) sec.current?.(n / 10)
      if (n <= 0) { clearInterval(t); setTimeout(() => end.current(), 0); return 0 }
      return n
    }), 100)
    return () => clearInterval(t)
  }, [running])
  return [left, setLeft] as const
}

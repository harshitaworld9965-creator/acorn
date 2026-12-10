import { useEffect, useMemo } from 'react'
import { CHEERS } from '../lib/constants'

// A little pop-up at the bottom: the hedgehog cheers when you finish something.
// It doesn't block the screen, so you can keep ticking things off.
export default function Cheer({ pose = 'cheering', words, onDone }) {
  const text = useMemo(() => words || CHEERS[Math.floor(Math.random() * CHEERS.length)], [words])

  useEffect(() => {
    const t = setTimeout(onDone, 2200)
    return () => clearTimeout(t)
  }, [onDone])

  return (
    <div className="cheer" role="status" onClick={onDone}>
      <img src={`/hedgehog/${pose}.webp`} alt="" />
      <p>{text}</p>
    </div>
  )
}

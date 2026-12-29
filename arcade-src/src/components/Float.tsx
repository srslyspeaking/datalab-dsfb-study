import { AnimatePresence, motion } from 'framer-motion'

export function Float({ id, text, color }: { id: number; text: string; color: string }) {
  return (
    <AnimatePresence>
      {id > 0 && <motion.div key={id} initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -60 }} transition={{ duration: 1, ease: 'easeOut' }}
        className="px absolute right-4 top-4 pointer-events-none text-[23px]" style={{ color, textShadow: '3px 3px 0 #000' }}>{text}</motion.div>}
    </AnimatePresence>
  )
}

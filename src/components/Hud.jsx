import { useStore, STAT_META, levelFromXp, titleFor } from '../store.js'

export function Hud() {
  const stats = useStore((s) => s.stats)
  const bondXp = useStore((s) => s.bondXp)
  const modelName = useStore((s) => s.modelName)
  if (!modelName) return null

  const level = levelFromXp(bondXp)
  const xpIn = Math.round(bondXp % 100)

  return (
    <div className="hud">
      <div className="bond">
        <span className="bond-lv">Lv.{level}</span>
        <span className="bond-title">{titleFor(level)}</span>
        <div className="bond-bar">
          <i style={{ width: xpIn + '%' }} />
        </div>
        <span className="bond-xp">{xpIn}/100</span>
      </div>

      <div className="stats">
        {STAT_META.map((m) => {
          const v = Math.round(stats[m.key])
          const low = v < 25
          return (
            <div className="stat" key={m.key} title={m.label}>
              <span className="stat-emoji">{m.emoji}</span>
              <div className="stat-bar">
                <i style={{ width: v + '%', background: low ? '#e24b4a' : m.color }} />
              </div>
              <span className={'stat-val' + (low ? ' low' : '')}>{v}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

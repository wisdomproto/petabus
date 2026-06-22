import { useState } from 'react'
import { useStore } from '../store.js'

export function Missions() {
  const missions = useStore((s) => s.missions)
  const points = useStore((s) => s.points)
  const claimMission = useStore((s) => s.claimMission)
  const [open, setOpen] = useState(false)

  const claimable = missions.filter((m) => m.progress >= m.goal && !m.claimed).length
  const allDone = missions.every((m) => m.claimed)

  return (
    <>
      <button className="missions-fab" onClick={() => setOpen(true)} aria-label="미션">
        📋<span className="lbl"> 미션</span>
        {claimable > 0 && <span className="badge">{claimable}</span>}
      </button>

      {open && (
        <div className="result-overlay" onClick={() => setOpen(false)}>
          <div className="missions-card" onClick={(e) => e.stopPropagation()}>
            <div className="missions-head">
              <span>오늘의 미션</span>
              <span className="pts">⭐ {points}</span>
            </div>

            {missions.map((m) => {
              const prog = Math.min(m.progress, m.goal)
              const ready = m.progress >= m.goal
              return (
                <div key={m.id} className={'mission' + (m.claimed ? ' claimed' : '')}>
                  <div className="m-emoji">{m.emoji}</div>
                  <div className="m-body">
                    <div className="m-label">
                      {m.label} <b>{prog}/{m.goal}</b>
                    </div>
                    <div className="m-bar">
                      <i style={{ width: (prog / m.goal) * 100 + '%' }} />
                    </div>
                  </div>
                  {m.claimed ? (
                    <span className="m-check">✓</span>
                  ) : ready ? (
                    <button className="m-claim" onClick={() => claimMission(m.id)}>
                      받기
                    </button>
                  ) : (
                    <span className="m-reward">+{m.reward}</span>
                  )}
                </div>
              )
            })}

            <div className="missions-foot">
              {allDone ? '🏆 전부 완료! 보너스 획득!' : `전부 완료 시 +${30} 보너스`}
            </div>
            <button className="btn primary" onClick={() => setOpen(false)}>
              닫기
            </button>
          </div>
        </div>
      )}
    </>
  )
}

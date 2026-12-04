interface Point {
  date: string
  value: number
}

export function Trend({ title, unit, points, testId, embedded = false }: { title: string; unit: string; points: Point[]; testId: string; embedded?: boolean }) {
  const latest = points[points.length - 1]
  const Tag = embedded ? 'div' : 'section'
  return (
    <Tag className={embedded ? undefined : 'card'} data-testid={testId}>
      <div className="pet-head">
        <h2>{title}</h2>
        {latest ? <strong>{latest.value} {unit}</strong> : null}
      </div>
      {points.length === 0 ? <p className="muted">未有{title}記錄，唔會估一條曲線。</p> : <Chart points={points} />}
      {latest ? <p className="muted">最新 {latest.date}，共 {points.length} 筆</p> : null}
    </Tag>
  )
}

function Chart({ points }: { points: Point[] }) {
  const width = 320
  const height = 120
  const pad = 12
  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const coords = points.map((point, index) => {
    const x = pad + (index * (width - pad * 2)) / Math.max(points.length - 1, 1)
    const y = height - pad - ((point.value - min) / span) * (height - pad * 2)
    return [x, y] as const
  })
  const line = coords.map(([x, y]) => `${x},${y}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="走勢圖">
      <polyline fill="none" stroke="#0e6b63" strokeWidth="2.5" points={line} />
      {coords.map(([x, y], index) => <circle key={points[index].date + index} cx={x} cy={y} r="3.5" fill="#123f3c" />)}
    </svg>
  )
}

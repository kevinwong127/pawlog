export function DayPick({
  value,
  onChange,
  testId = 'record-day',
}: {
  value: 'today' | 'yesterday'
  onChange: (next: 'today' | 'yesterday') => void
  testId?: string
}) {
  return (
    <div className="day-pick" data-testid={testId}>
      <span className="muted">記低邊日</span>
      <div className="row">
        <button className={value === 'today' ? 'btn' : 'btn secondary'} type="button" data-testid={`${testId}-today`} onClick={() => onChange('today')}>今日</button>
        <button className={value === 'yesterday' ? 'btn' : 'btn secondary'} type="button" data-testid={`${testId}-yesterday`} onClick={() => onChange('yesterday')}>尋日</button>
      </div>
    </div>
  )
}

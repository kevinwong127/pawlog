import { formatAcceptedAt, loadTermsAcceptance } from '../lib/terms'

export function LegalLinks({
  onOpen,
  showAcceptance = false,
  testIdPrefix = 'open',
}: {
  onOpen: (doc: 'terms' | 'disclaimer') => void
  showAcceptance?: boolean
  testIdPrefix?: string
}) {
  const acceptance = showAcceptance ? loadTermsAcceptance() : null
  return (
    <section className="card stack">
      <h2>條款及聲明</h2>
      <p className="muted">登記或使用前須同意使用條款及平台免責聲明。同意之後仍可在此再閱讀。</p>
      {acceptance ? (
        <p data-testid="terms-accepted">已同意版本 {acceptance.version} · {formatAcceptedAt(acceptance.acceptedAt)}</p>
      ) : null}
      <button className="btn secondary" type="button" data-testid={`${testIdPrefix}-terms`} onClick={() => onOpen('terms')}>使用條款</button>
      <button className="btn secondary" type="button" data-testid={`${testIdPrefix}-disclaimer`} onClick={() => onOpen('disclaimer')}>平台免責聲明</button>
    </section>
  )
}

export function LegalDoc({ title, body, onClose }: { title: string; body: string; onClose?: () => void }) {
  return (
    <section className="legal-doc" data-testid="legal-doc">
      <header className="legal-head">
        <div>
          <p className="mast-kicker">智絆 Pawlog</p>
          <h1>{title}</h1>
        </div>
        {onClose ? <button className="btn secondary" type="button" data-testid="legal-close" onClick={onClose}>返回</button> : null}
      </header>
      <article className="card legal-body">{body}</article>
    </section>
  )
}

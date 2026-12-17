export function Header({ onStart }: { onStart: () => void }) {
  return (
    <header className="lp-header">
      <div className="lp-header-inner">
        <span className="lp-logo">Huddle</span>
        <button
          type="button"
          className="lp-btn lp-btn-primary lp-btn-sm"
          onClick={onStart}
        >
          Create a room
        </button>
      </div>
    </header>
  );
}

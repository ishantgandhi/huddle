import { GITHUB_URL } from "./content";

export function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-inner">
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        <span>Built by Ishant</span>
      </div>
    </footer>
  );
}

import { GlassV } from './GlassV.tsx'
import { Logo } from './Logo.tsx'
import { projects } from './projects.ts'

/** Shown on the right of the footer, e.g. { label: 'GitHub', href: 'https://github.com/…' }. */
const links: { label: string; href: string }[] = []

function Arrow({ to }: { to: 'down' | 'away' }) {
  return (
    <svg className="arrow" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <path d={to === 'down' ? 'M6 1v10M1.5 6.5 6 11l4.5-4.5' : 'M1.5 10.5l9-9M3.5 1.5h7v7'} />
    </svg>
  )
}

export default function App() {
  return (
    <>
      <main>
        <div className="intro">
          <GlassV />
          <h1>Vectrum</h1>
          <a className="to-projects" href="#projects">
            Projects <Arrow to="down" />
          </a>
        </div>
        <div id="projects">
          {projects.map((project) => (
            <section className="project" key={project.name} aria-label={project.name}>
              <div>
                <h2>{project.name}</h2>
                <p>{project.line}</p>
              </div>
              <div className="project-links">
                {project.links.map((link) => (
                  <a key={link.href} href={link.href}>
                    {link.label} <Arrow to="away" />
                  </a>
                ))}
              </div>
              <picture>
                <source media="(max-width: 40rem)" srcSet={project.phonePicture} width="1380" height="1300" />
                <img src={project.picture} width="2560" height="1440" loading="lazy" alt={project.alt} />
              </picture>
            </section>
          ))}
        </div>
      </main>
      <footer>
        <p>
          <Logo />© {new Date().getFullYear()} Vectrum
        </p>
        {links.length > 0 && (
          <nav aria-label="Vectrum links">
            {links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </footer>
    </>
  )
}

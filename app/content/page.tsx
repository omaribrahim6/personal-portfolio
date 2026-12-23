import Link from 'next/link'
import { ArrowRight, Clapperboard, FlaskConical } from 'lucide-react'
import { tools } from './tools'

const title = 'Tools from my videos | Omar Ibrahim'
const description = 'Find the tool you saw in a reel and copy its setup prompt into your coding agent.'
export const metadata = {
  title, description, alternates: { canonical: '/content' },
  openGraph: { title, description, url: '/content' },
  twitter: { title, description },
}

export default function Content() {
  return (
    <>
      <h1 className="font-display text-5xl leading-none font-extrabold tracking-tight sm:text-7xl">Tools from my videos</h1>
      <p className="mt-4 text-xl text-soft">Pick a tool to get its setup prompt and GitHub repo.</p>
      <ul className="mt-10 divide-y divide-line border-y border-line">
        {tools.map(tool => (
          <li key={tool.slug}>
            <Link className="group flex items-center gap-4 py-7 sm:gap-7" href={'/content/' + tool.slug}>
              {tool.slug === 'workflow-lab' ? <FlaskConical className="shrink-0 text-hooker" size={32} /> : <Clapperboard className="shrink-0 text-prussian" size={32} />}
              <div>
                <h2 className="font-display text-2xl leading-tight font-extrabold group-hover:text-scarlet sm:text-3xl">{tool.name}</h2>
                <p className="mt-1 leading-snug text-soft">{tool.summary}</p>
              </div>
              <ArrowRight className="ml-auto shrink-0 group-hover:text-scarlet" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

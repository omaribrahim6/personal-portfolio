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
      <h1 className="sign text-[clamp(3rem,10.5vw,6.4rem)]">Tools from my videos</h1>
      <p className="mt-6 text-xl font-semibold">Pick a tool to get its setup prompt and GitHub repo.</p>
      <ul className="mt-10 grid gap-7">
        {tools.map(tool => (
          <li key={tool.slug}>
            <Link className="key group w-full justify-start! gap-5! rounded-xl! px-6! py-6! sm:gap-7!" href={'/content/' + tool.slug}>
              {tool.slug === 'workflow-lab' ? <FlaskConical className="shrink-0 text-cobalt" size={36} /> : <Clapperboard className="shrink-0 text-tomato" size={36} />}
              <span>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{tool.name}</h2>
                <span className="mt-1.5 block leading-snug font-medium">{tool.summary}</span>
              </span>
              <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

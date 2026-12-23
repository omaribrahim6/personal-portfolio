import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, Star } from 'lucide-react'
import { links } from '../../content'
import Prompt from '../Prompt'
import { tools } from '../tools'

export function generateStaticParams() {
  return tools.map(({ slug }) => ({ slug }))
}

async function getTool(params: Promise<{ slug: string }>) {
  const { slug } = await params
  return tools.find(tool => tool.slug === slug) ?? notFound()
}

export async function generateMetadata({ params }: PageProps<'/content/[slug]'>) {
  const tool = await getTool(params)
  const title = tool.name + ' | Omar Ibrahim'
  const url = '/content/' + tool.slug
  const description = tool.summary
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url },
    twitter: { title, description },
  }
}

export default async function ToolPage({ params }: PageProps<'/content/[slug]'>) {
  const tool = await getTool(params)
  const repo = links.github + '/' + tool.slug

  return (
    <>
      <Link className="inline-flex items-center gap-2 text-peri hover:text-cream" href="/content"><ArrowLeft size={18} /> All tools</Link>
      <h1 className="mt-4 font-display text-5xl tracking-tight sm:text-7xl">{tool.name}</h1>
      <p className="mt-5 text-lg text-lilac">{tool.description}</p>
      <Prompt key={tool.slug} text={tool.prompt} />
      <div className="flex flex-wrap gap-3 text-base">
        {tool.website && (
          <a className="flex grow items-center justify-center gap-2 rounded-lg bg-cream px-3 py-3 font-semibold text-ink hover:bg-gold" href={tool.website} target="_blank" rel="noreferrer">
            Download at {tool.website.replace(/^https?:\/\//, '')} <ArrowUpRight size={17} />
          </a>
        )}
        <a className="flex grow items-center justify-center gap-2 rounded-lg border border-peri/60 px-3 py-3 hover:border-cream" href={repo + '#readme'} target="_blank" rel="noreferrer">
          Open GitHub <ArrowUpRight size={17} />
        </a>
        <a className="flex grow items-center justify-center gap-2 rounded-lg border border-peri/60 px-3 py-3 hover:border-gold" href={repo} target="_blank" rel="noreferrer">
          <Star size={17} className="text-gold" /> Star the repo
        </a>
      </div>
      <p className="mt-3 text-sm text-lilac">To star it, sign in to GitHub and click Star at the top of the repo.</p>
    </>
  )
}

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
      <Link className="go" href="/content"><ArrowLeft size={18} /> All tools</Link>
      <h1 className="sign mt-5 text-[clamp(2.8rem,9.5vw,6rem)] wrap-anywhere">{tool.name}</h1>
      <p className="mt-6 max-w-2xl text-xl font-medium">{tool.description}</p>
      <Prompt key={tool.slug} text={tool.prompt} />
      <div className="flex flex-wrap gap-5">
        <a className="key grow" href={repo + '#readme'} target="_blank" rel="noreferrer">Open GitHub <ArrowUpRight size={17} /></a>
        <a className="key grow" href={repo} target="_blank" rel="noreferrer"><Star size={17} /> Star the repo</a>
      </div>
      <p className="mt-6">To star it, sign in to GitHub and click Star at the top of the repo.</p>
    </>
  )
}

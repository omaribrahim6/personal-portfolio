import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, Star } from 'lucide-react'
import { links } from '../../content'
import Prompt from '../Prompt'
import { tools } from '../tools'
import styles from '../content.module.css'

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
      <h1 className={styles.title}>{tool.name}</h1>
      <p className={styles.lede}>{tool.description}</p>
      <Prompt key={tool.slug} text={tool.prompt} />
      <div className={styles.links}>
        <a className="go" href={repo + '#readme'} target="_blank" rel="noreferrer">Open GitHub <ArrowUpRight size={17} /></a>
        <a className="go" href={repo} target="_blank" rel="noreferrer"><Star size={17} /> Star the repo</a>
      </div>
      <p className={styles.note}>To star it, sign in to GitHub and click Star at the top of the repo.</p>
    </>
  )
}

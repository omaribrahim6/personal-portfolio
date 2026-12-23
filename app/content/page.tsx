import Link from 'next/link'
import { ArrowRight, Clapperboard, FlaskConical } from 'lucide-react'
import { tools } from './tools'
import styles from './content.module.css'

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
      <h1 className={styles.title}>Tools from my videos</h1>
      <p className={styles.lede}>Pick a tool to get its setup prompt and GitHub repo.</p>
      <ul className={styles.tools}>
        {tools.map(tool => (
          <li key={tool.slug}>
            <Link className={styles.tool} href={'/content/' + tool.slug}>
              {tool.slug === 'workflow-lab' ? <FlaskConical size={34} /> : <Clapperboard size={34} />}
              <div>
                <h2>{tool.name}</h2>
                <p>{tool.summary}</p>
              </div>
              <ArrowRight />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

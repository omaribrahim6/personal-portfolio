import Contact from './chapters/Contact'
import Home from './chapters/Home'
import OffHours from './chapters/OffHours'
import Shell from './chapters/Shell'
import Story from './chapters/Story'
import Toolkit from './chapters/Toolkit'
import Wins from './chapters/Wins'
import Work from './chapters/Work'

// The page is a wall and the portfolio is a marble run bolted to it. One ball, from his name to the last line.
export default function Page() {
  return (
    <Shell>
      <main>
        <Home />
        <Story />
        <Work />
        <Wins />
        <Toolkit />
        <OffHours />
        <Contact />
      </main>
    </Shell>
  )
}

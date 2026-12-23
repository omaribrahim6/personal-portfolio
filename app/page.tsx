import Contact from './components/wall/Contact'
import Hero from './components/wall/Hero'
import OffHours from './components/wall/OffHours'
import Shell from './components/wall/Shell'
import Story from './components/wall/Story'
import Toolkit from './components/wall/Toolkit'
import Wins from './components/wall/Wins'
import Work from './components/wall/Work'

// The page is one machine bolted to a painted wall. A ball goes in at the top, and scrolling is the motor.
// These are the walls and the words; app/components/machine is everything that sticks out of them.
export default function Home() {
  return (
    <Shell>
      <main>
        <Hero />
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

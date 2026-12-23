import Creek from './components/Creek'
import Forest from './components/Forest'
import Range from './components/Range'
import Sheet from './components/Sheet'
import Summit from './components/Summit'
import Works from './components/Works'

export default function Home() {
  return (
    <Sheet>
      <main>
        <Summit />
        <Range />
        <Works />
        <Forest />
        <Creek />
      </main>
    </Sheet>
  )
}

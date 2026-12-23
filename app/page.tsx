import Creek from './components/Creek'
import Forest from './components/Forest'
import Header from './components/Header'
import Lake from './components/Lake'
import Range from './components/Range'
import Sea from './components/Sea'
import Sheet from './components/Sheet'
import Summit from './components/Summit'
import Works from './components/Works'

export default function Home() {
  return (
    <Sheet>
      <Header />
      <main>
        <Summit />
        <Range />
        <Works />
        <Forest />
        <Creek />
        <Lake />
        <Sea />
      </main>
    </Sheet>
  )
}

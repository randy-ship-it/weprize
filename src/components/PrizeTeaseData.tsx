import { useMemo } from 'react'
import { useContests } from '../hooks/useContests'
import { PrizeTease } from './PrizeTease'
import { selectPrizeExamples } from '../lib/prizeTease'

/** Split out so the 300 kB contest data loads after the pricing copy has rendered. */
export function PrizeTeaseData() {
  const { contests } = useContests()
  const examples = useMemo(() => selectPrizeExamples(contests), [contests])
  return <PrizeTease examples={examples} />
}

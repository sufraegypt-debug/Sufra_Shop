import React from 'react'
import StepSection from '../_Components/StepSection'
import FAQSection from '../_Components/FAQSection'
import StillHungrySection from '../_Components/StillHungry'

export const dynamic = "force-dynamic";

export default function page() {
  return (
    <>
      <StepSection/>
      <FAQSection/>
      <StillHungrySection/>
    </>
  )
}

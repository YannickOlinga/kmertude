import { Suspense } from 'react'
import Navbar from '../components/Navbar'
import Hero from '../components/hero'
import AcadomiaInspiredSection from '../components/AcadomiaInspiredSection'
import ChiffresSection from '../components/ChiffresSection'
import ContactCarteSection from '../components/ContactCarteSection'
import TeacherSelectionSection from '../components/TeacherSelectionSection'
import NearYouSection from '../components/NearYouSection'
import FormSection from '../components/FormSection'
import TestimonialSection from '../components/TestimonialSection'
import TrustSection from '../components/TrustSection'
import Footer from '../components/Footer'
import LazyOnView from '../components/LazyOnView'
import NewsletterSection from '../components/NewsletterSection'
import Reveal from '../components/Reveal'
import BackToTop from '../components/BackToTop'
  

function SectionPlaceholder({ height = 420 }: { height?: number }) {
  return <div aria-hidden="true" style={{ minHeight: height }} />
}

export default function home() {
  return (
    <div>
      <Navbar />
      <Hero />
      <Reveal><ChiffresSection /></Reveal>
      <Reveal><TeacherSelectionSection /></Reveal>
      <Reveal><AcadomiaInspiredSection /></Reveal>
      <Reveal><NearYouSection /></Reveal>
     
      <Reveal><FormSection /></Reveal>
      <LazyOnView fallback={<SectionPlaceholder height={620} />}>
        <Suspense fallback={<SectionPlaceholder height={620} />}>
          
        </Suspense>
      </LazyOnView>
      <Reveal><TrustSection /></Reveal>
      <Reveal><ContactCarteSection /></Reveal>
      <Reveal><TestimonialSection /></Reveal>
      <LazyOnView fallback={<SectionPlaceholder height={500} />}>
        <Suspense fallback={<SectionPlaceholder height={500} />}>
        
        </Suspense>
      </LazyOnView>
      <Reveal><NewsletterSection /></Reveal>
      <Footer />
      <BackToTop />
    </div>
  )
}

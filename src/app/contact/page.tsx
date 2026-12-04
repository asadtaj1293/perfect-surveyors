import type { Metadata } from "next";
import { ConsultationForm } from "@/components/consultation-form";
import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Get A Quotes",
  description:
    "Request a property survey quote from Rising Surveyors.",
};

export default function ContactPage() {
  return (
    <main id="main-content">
      <PageIntro
        breadcrumb="Get A Quotes"
        description="Tell us about the property and the survey you need. We’ll review your request and get back to you."
        eyebrow="Property survey quote"
        title="Get A Quotes"
      />
      <section className="section contact-section">
        <div className="container quote-layout">
          <div className="quote-form-panel" id="consultation-form">
            <ConsultationForm />
          </div>
        </div>
      </section>
    </main>
  );
}

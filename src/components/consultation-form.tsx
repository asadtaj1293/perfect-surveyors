"use client";

import { useState, type FormEvent } from "react";

type SubmissionState =
  | { status: "idle" }
  | { status: "submitting" }
  | {
      status: "success";
      firstName: string;
      email: string;
      reference: string;
    }
  | { status: "error"; message: string };

export function ConsultationForm() {
  const [state, setState] = useState<SubmissionState>({ status: "idle" });
  const [addressUnknown, setAddressUnknown] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.status === "submitting") return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const firstName = String(formData.get("firstName") ?? "");
    const email = String(formData.get("email") ?? "");
    setState({ status: "submitting" });

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      });
      const result: {
        message?: string;
        reference?: string;
      } = await response.json();

      if (!response.ok) {
        setState({
          status: "error",
          message:
            result.message ??
            "We couldn’t send your enquiry just now. Please try again shortly.",
        });
        return;
      }

      setState({
        status: "success",
        firstName,
        email,
        reference: result.reference ?? "",
      });
      form.reset();
      setAddressUnknown(false);
    } catch {
      setState({
        status: "error",
        message:
          "We couldn’t connect to send your enquiry. Please check your connection and try again.",
      });
    }
  }

  if (state.status === "success") {
    return (
      <div aria-live="polite" className="form-success quote-success" role="status">
        <span aria-hidden="true" className="success-check">✓</span>
        <span className="eyebrow">Quote request received</span>
        <h2>Thank you, {state.firstName}!</h2>
        <p>
          We’ve received your survey quote request. Our team will review the
          details and contact you at <strong>{state.email}</strong>.
        </p>
        {state.reference && <p className="reference-number">Reference: {state.reference}</p>}
        <button
          className="text-link button-as-link"
          onClick={() => setState({ status: "idle" })}
          type="button"
        >
          Send another quote request <span aria-hidden="true">↗</span>
        </button>
      </div>
    );
  }

  return (
    <form className="consultation-form quote-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <span className="eyebrow">Surveying requirements</span>
        <h2>Tell us about the property</h2>
        <p>Share a few details so we can prepare the right survey quote.</p>
      </div>

      <div className="quote-fields">
        <div className="form-field form-field-full">
          <label htmlFor="property-address">
            Property address <span aria-hidden="true">*</span>
          </label>
          <input
            autoComplete="street-address"
            id="property-address"
            maxLength={200}
            minLength={3}
            name="propertyAddress"
            placeholder={
              addressUnknown
                ? "Enter a town, area or postcode"
                : "Start typing the address or postcode..."
            }
            required
          />
          <button
            className="text-link button-as-link address-toggle"
            onClick={() => setAddressUnknown((unknown) => !unknown)}
            type="button"
          >
            {addressUnknown
              ? "I know the exact address"
              : "I don’t know the exact address"}
          </button>
        </div>
        <div className="form-field value-field">
          <label htmlFor="property-value">
            Value of property <span aria-hidden="true">*</span>
          </label>
          <div className="currency-input">
            <span aria-hidden="true">£</span>
            <input
              id="property-value"
              inputMode="numeric"
              max="1000000000"
              min="1"
              name="propertyValue"
              placeholder="e.g. 350000"
              required
              type="number"
            />
            <span aria-hidden="true">.00</span>
          </div>
        </div>
        <fieldset className="survey-options form-field-full">
          <legend>
            Select survey type <span aria-hidden="true">*</span>
          </legend>
          <div className="survey-option-grid">
            <label className="survey-option">
              <input
                name="surveyType"
                required
                type="radio"
                value="Level 2 Survey"
              />
              <span className="survey-option-content">
                <strong>
                  Level 2 Survey <span>(Homebuyers Survey)</span>
                </strong>
                <span>
                  Inspects visible defects and can include an optional market
                  valuation.
                </span>
                <span className="survey-suitability">
                  <strong>Not usually suitable for:</strong>
                  <span>Listed buildings</span>
                  <span>Pre-1945 properties</span>
                  <span>
                    Substantially altered or renovated properties
                  </span>
                </span>
                <span className="survey-radio-label">HomeBuyer Report</span>
              </span>
            </label>
            <label className="survey-option">
              <input
                name="surveyType"
                required
                type="radio"
                value="Level 3 Survey"
              />
              <span className="survey-option-content">
                <strong>
                  Level 3 Survey <span>(Building Survey)</span>
                </strong>
                <span>
                  A detailed report on the property’s condition, defects and
                  repair options.
                </span>
                <span className="survey-suitability">
                  <strong>
                    Suitable for all buildings, including listed, older,
                    substantially altered or renovated properties.
                  </strong>
                </span>
                <span className="survey-radio-label">Building Survey</span>
              </span>
            </label>
          </div>
        </fieldset>
        <div className="form-field form-field-full">
          <label htmlFor="instructions">Special instructions</label>
          <textarea
            id="instructions"
            maxLength={2000}
            name="instructions"
            placeholder="List specific concerns, e.g. damp, roof, cracks or listed building..."
            rows={4}
          />
        </div>
      </div>

      <section aria-labelledby="your-details-title" className="quote-details">
        <div className="form-heading">
          <span className="eyebrow">Your details</span>
          <h2 id="your-details-title">Where should we send your quote?</h2>
          <p>We’ll only use your details to respond to this request.</p>
        </div>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="first-name">
              First name <span aria-hidden="true">*</span>
            </label>
            <input
              autoComplete="given-name"
              id="first-name"
              maxLength={50}
              minLength={1}
              name="firstName"
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="last-name">
              Last name <span aria-hidden="true">*</span>
            </label>
            <input
              autoComplete="family-name"
              id="last-name"
              maxLength={50}
              minLength={1}
              name="lastName"
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="email">
              Email address <span aria-hidden="true">*</span>
            </label>
            <input
              autoComplete="email"
              id="email"
              maxLength={254}
              name="email"
              required
              type="email"
            />
          </div>
          <div className="form-field">
            <label htmlFor="phone">
              Phone number <span aria-hidden="true">*</span>
            </label>
            <input
              autoComplete="tel"
              id="phone"
              maxLength={30}
              name="phone"
              required
              type="tel"
            />
          </div>
          <div aria-hidden="true" className="honeypot">
            <label htmlFor="website">Leave this field empty</label>
            <input
              autoComplete="off"
              id="website"
              name="website"
              tabIndex={-1}
            />
          </div>
          <div className="form-field form-field-full">
            <label className="consent-label" htmlFor="consent">
              <input id="consent" name="consent" required type="checkbox" />
              <span>I agree to be contacted about this quote request.</span>
            </label>
          </div>
          <div className="form-field form-field-full">
            <label className="consent-label" htmlFor="marketing-consent">
              <input
                id="marketing-consent"
                name="marketingConsent"
                type="checkbox"
              />
              <span>
                Yes, I’d like occasional property and homebuyer advice by email.
              </span>
            </label>
          </div>
        </div>
      </section>

      {state.status === "error" && (
        <p aria-live="polite" className="form-error" role="alert">
          <span aria-hidden="true">!</span> {state.message}
        </p>
      )}

      <div className="form-submit-row quote-submit-row">
        <button
          className="button button-dark"
          disabled={state.status === "submitting"}
          type="submit"
        >
          {state.status === "submitting" ? (
            <>
              Sending request <span aria-hidden="true" className="loading-dot" />
            </>
          ) : (
            <>
              Get A Quotes <span aria-hidden="true">↗</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

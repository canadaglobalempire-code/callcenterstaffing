'use client';

import { useState, useRef, useId, useEffect, cloneElement, isValidElement, forwardRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, ArrowRight, AlertCircle, ShieldCheck, Send } from 'lucide-react';
import Script from 'next/script';
import { cn } from '@/lib/utils';
import { submitLead, LEAD_SUBJECT, thanksName, focusFirstInvalid } from '@/lib/lead-client';
import { SPLITFORMS_KEY } from '@/lib/splitforms';
import { trackLeadSubmission } from '@/lib/analytics';
import { Recaptcha, type RecaptchaHandle } from './Recaptcha';
import { PhoneField, DEFAULT_DIAL, isDialCodePrefix, isValidDialCode, isValidNationalNumber, isValidE164, toE164 } from './PhoneField';

// Every field is required so each lead arrives complete. The website must be a
// real address: a bare domain (company.com) or a full URL.
const WEBSITE_RE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([\/?#].*)?$/i;
const schema = z.object({
  name: z.string().min(2, 'Enter your name'),
  email: z.string().email('Enter a valid work email'),
  company: z.string().min(2, 'Enter your company').max(160),
  website: z.string().trim().regex(WEBSITE_RE, 'Enter your company website, e.g. company.com'),
  phoneDial: z.string().refine(isValidDialCode, 'Enter a valid country code, e.g. +44'),
  phone: z
    .string()
    .trim()
    .min(1, 'Enter your mobile number')
    .refine(isValidNationalNumber, 'Enter a valid phone number'),
  agentCount: z.enum(['1-9', '10-49', '50-199', '200-499', '500+'], {
    errorMap: () => ({ message: 'Select how many agents you need' }),
  }),
  region: z.enum(['onshore-us', 'nearshore-latam', 'offshore-asia', 'multi-region', 'open'], {
    errorMap: () => ({ message: 'Select a region' }),
  }),
}).superRefine((v, ctx) => {
  // Same rule as app/api/lead: 7-15 digits in total, starting with a known dial code.
  if (isValidDialCode(v.phoneDial) && isValidNationalNumber(v.phone) && !isValidE164(toE164(v.phoneDial, v.phone))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: 'Enter a valid phone number' });
  }
});

type FormValues = z.infer<typeof schema>;

const AGENT_OPTIONS: { value: FormValues['agentCount']; label: string }[] = [
  { value: '1-9', label: '1–9 agents' },
  { value: '10-49', label: '10–49 agents' },
  { value: '50-199', label: '50–199 agents' },
  { value: '200-499', label: '200–499 agents' },
  { value: '500+', label: '500+ agents' },
];
const REGION_OPTIONS: { value: NonNullable<FormValues['region']>; label: string }[] = [
  { value: 'onshore-us', label: 'Onshore (US / Canada)' },
  { value: 'nearshore-latam', label: 'Nearshore (Latin America)' },
  { value: 'offshore-asia', label: 'Offshore (Asia / Africa)' },
  { value: 'multi-region', label: 'Multi-region' },
  { value: 'open', label: 'Open to recommendation' },
];

const fieldClass =
  'h-12 w-full rounded-xl border border-white/20 bg-white px-4 text-[15px] text-navy-950 font-medium shadow-sm transition-colors focus:border-accent-500 focus:ring-2 focus:ring-accent-500/30 focus:outline-none placeholder:text-navy-700/55 placeholder:font-normal';
// Red border + soft red ring on a field that failed validation; cleared as soon
// as the field becomes valid (react-hook-form revalidates on change after submit).
const errorRing = (on: unknown) => (on ? '!border-red-500 ring-2 ring-red-500/30' : '');

export function HeroQuoteForm() {
  const formId = useId();
  const fieldId = (name: string) => `${formId}-${name}`;
  const [submitted, setSubmitted] = useState(false);
  const [thanks, setThanks] = useState('Thanks!');
  const [showBanner, setShowBanner] = useState(false);
  const [captchaMissing, setCaptchaMissing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<RecaptchaHandle>(null);
  const renderedAtRef = useRef(Date.now());
  const honeypotRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setValue,
    trigger,
    clearErrors,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      company: '',
      website: '',
      phoneDial: DEFAULT_DIAL,
      phone: '',
      agentCount: undefined,
      region: undefined,
    },
  });

  // Back to an empty, working form ~6 s after the thank-you (or on the button).
  const backToForm = () => {
    renderedAtRef.current = Date.now();
    setSubmitted(false);
  };
  useEffect(() => {
    if (!submitted) return;
    const t = setTimeout(() => {
      renderedAtRef.current = Date.now();
      setSubmitted(false);
    }, 6000);
    return () => clearTimeout(t);
  }, [submitted]);

  useEffect(() => {
    if (captchaToken) setCaptchaMissing(false);
  }, [captchaToken]);

  const hasErrors = Object.keys(errors).length > 0 || captchaMissing;

  // Missing/invalid fields: nothing is sent; banner, red fields, scroll to the first.
  const onInvalid = (fieldErrors: Record<string, unknown> = {}) => {
    setCaptchaMissing(!captchaToken);
    setShowBanner(true);
    focusFirstInvalid(formRef.current, Object.keys(fieldErrors));
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    if (!captchaToken) {
      onInvalid();
      return;
    }
    setShowBanner(false);
    try {
      await submitLead({
        source: 'HeroQuoteForm',
        subject: LEAD_SUBJECT,
        renderedAt: renderedAtRef.current,
        companyWebsite: honeypotRef.current?.value,
        form: formRef.current,
        fields: {
          name: values.name,
          email: values.email,
          company: values.company,
          website: values.website,
          phone: toE164(values.phoneDial, values.phone),
          agentCount: values.agentCount,
          region: values.region,
          'g-recaptcha-response': captchaToken,
        },
      });
      trackLeadSubmission('HeroQuoteForm');
      setThanks(thanksName(values.name));
      reset();
      clearErrors();
      setShowBanner(false);
      setCaptchaMissing(false);
      captchaRef.current?.reset();
      setCaptchaToken(null);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      captchaRef.current?.reset();
      setCaptchaToken(null);
    }
  };

  return (
    <div className="relative">
      {/* Floating compliance badge — top right */}
      <div className="absolute -top-3 -right-3 z-10 hidden sm:flex items-center gap-2 rounded-full bg-accent-500 px-4 py-2 shadow-2xl ring-4 ring-navy-950">
        <ShieldCheck className="h-4 w-4 text-white" strokeWidth={2.5} />
        <span className="text-[11px] font-bold uppercase tracking-wider text-white">
          90-day guarantee
        </span>
      </div>

      <div className="rounded-3xl bg-white/[0.04] backdrop-blur-md ring-1 ring-white/15 shadow-2xl p-7 lg:p-8">
        {submitted ? (
          <div className="text-center py-8">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-500 text-white shadow-xl">
              <Check className="h-7 w-7" strokeWidth={2.5} />
            </span>
            <h3 role="status" className="mt-5 font-display text-2xl font-bold tracking-tight text-white">
              {thanks}
            </h3>
            <p className="mt-3 text-white/75 max-w-sm mx-auto text-[15px]">
              Your inquiry has been received. One of our representatives will reach out to you.
            </p>
            <button
              type="button"
              onClick={backToForm}
              className="mt-5 text-sm font-semibold text-accent-500 hover:text-accent-400"
            >
              Submit another inquiry
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl lg:text-2xl font-extrabold tracking-tight text-white">
                  Get a quote
                </h2>
                <p className="mt-1 text-sm text-white/65">
                  Written quote in one business day. No obligation.
                </p>
              </div>
            </div>

            <form ref={formRef} data-sf-key={SPLITFORMS_KEY} onSubmit={handleSubmit(onSubmit, onInvalid)} className="mt-6 grid gap-3.5" noValidate>
              <Script src="https://splitforms.com/embed.js" strategy="afterInteractive" />
              <input
                ref={honeypotRef}
                type="text"
                name="companyWebsite"
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />

              {showBanner && hasErrors && (
                <p
                  role="alert"
                  className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300"
                >
                  <AlertCircle className="h-4 w-4 flex-none" />
                  Please complete the highlighted fields below.
                </p>
              )}

              <Field id={fieldId('name')} label="Your name" error={errors.name?.message}>
                <input
                  id={fieldId('name')}
                  {...register('name')}
                  className={cn(fieldClass, errorRing(errors.name))}
                  placeholder="Your name *"
                />
              </Field>

              <Field id={fieldId('company')} label="Company" error={errors.company?.message}>
                <input
                  id={fieldId('company')}
                  {...register('company')}
                  className={cn(fieldClass, errorRing(errors.company))}
                  placeholder="Company *"
                />
              </Field>

              <Field id={fieldId('website')} label="Website" error={errors.website?.message}>
                <input
                  id={fieldId('website')}
                  type="text"
                  {...register('website')}
                  className={cn(fieldClass, errorRing(errors.website))}
                  placeholder="Website (yourcompany.com) *"
                />
              </Field>

              <Field id={fieldId('email')} label="Company email" error={errors.email?.message}>
                <input
                  id={fieldId('email')}
                  type="email"
                  {...register('email')}
                  className={cn(fieldClass, errorRing(errors.email))}
                  placeholder="you@company.com *"
                />
              </Field>

              <Field id={fieldId('phone')} label="Phone number" error={errors.phoneDial?.message ?? errors.phone?.message}>
                <PhoneField
                  id={fieldId('phone')}
                  fieldClass={cn(fieldClass, errorRing(errors.phone || errors.phoneDial))}
                  groupFocusClass="group-focus-within:border-accent-500 group-focus-within:ring-2 group-focus-within:ring-accent-500/30"
                  dialField={register('phoneDial')}
                  numberField={register('phone')}
                  dial={watch('phoneDial')}
                  onDialSelect={(dial) => setValue('phoneDial', dial, { shouldValidate: true })}
                  onDialTyped={(dial) => {
                    // A partly typed code ("+3" on the way to "+380") waits for blur/submit;
                    // an unknown complete code (+999) or a real one is checked right away.
                    if (isDialCodePrefix(dial) && !isValidDialCode(dial)) clearErrors('phoneDial');
                    else void trigger('phoneDial');
                  }}
                  dialInvalid={errors.phoneDial ? true : undefined}
                  placeholder="Phone number *"
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={fieldId('agentCount')} className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Agents needed <span aria-hidden="true" className="text-accent-500">*</span>
                  </label>
                  <Select aria-invalid={errors.agentCount ? true : undefined} aria-describedby={errors.agentCount ? `${fieldId('agentCount')}-error` : undefined} id={fieldId('agentCount')} {...register('agentCount')} className={errorRing(errors.agentCount)} options={AGENT_OPTIONS} placeholder="Select size" />
                  {errors.agentCount?.message && (
                    <p id={`${fieldId('agentCount')}-error`} className="inline-flex items-center gap-1 text-xs text-accent-500 font-medium">
                      <AlertCircle className="h-3 w-3" />
                      {errors.agentCount.message}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={fieldId('region')} className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Region <span aria-hidden="true" className="text-accent-500">*</span>
                  </label>
                  <Select aria-invalid={errors.region ? true : undefined} aria-describedby={errors.region ? `${fieldId('region')}-error` : undefined} id={fieldId('region')} {...register('region')} className={errorRing(errors.region)} options={REGION_OPTIONS} placeholder="Select region" />
                  {errors.region?.message && (
                    <p id={`${fieldId('region')}-error`} className="inline-flex items-center gap-1 text-xs text-accent-500 font-medium">
                      <AlertCircle className="h-3 w-3" />
                      {errors.region.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-1">
                <div
                  data-captcha
                  className={cn('w-fit rounded-md', captchaMissing && 'ring-2 ring-red-500 ring-offset-2 ring-offset-navy-950')}
                >
                  <Recaptcha ref={captchaRef} onChange={setCaptchaToken} theme="dark" />
                </div>
                {captchaMissing && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-accent-500 font-medium">
                    <AlertCircle className="h-3 w-3" />
                    Please confirm you are not a robot.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="group relative mt-4 inline-flex h-[60px] w-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-br from-accent-500 to-accent-400 pl-5 pr-2 text-left text-white shadow-[0_10px_30px_-10px_rgba(249,115,22,0.55)] transition-all hover:shadow-[0_18px_40px_-10px_rgba(249,115,22,0.65)] hover:-translate-y-0.5 disabled:opacity-60 disabled:translate-y-0 disabled:cursor-not-allowed"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-white/15 backdrop-blur-sm">
                    <Send className="h-4 w-4" strokeWidth={2.25} />
                  </span>
                  <span className="flex flex-col leading-tight min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">
                      {isSubmitting ? 'Submitting' : 'Protected · 1 business day'}
                    </span>
                    <span className="text-[15px] font-extrabold tracking-tight truncate">
                      {isSubmitting ? 'Sending your request…' : 'Get a quote'}
                    </span>
                  </span>
                </span>
                <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-white text-accent-500 shadow-md transition-transform group-hover:translate-x-1">
                  <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
                </span>
              </button>

              {submitError && (
                <p
                  role="alert"
                  className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300 font-medium"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  {submitError}
                </p>
              )}

              <p className="text-[11px] leading-relaxed text-white/50 text-center">
                We never sell or share your information. By submitting, you agree we may contact
                you about your staffing needs.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ 'aria-invalid'?: boolean; 'aria-describedby'?: string }>, {
            'aria-invalid': error ? true : undefined,
            'aria-describedby': error ? `${id}-error` : undefined,
          })
        : children}
      {error && (
        <p id={`${id}-error`} className="inline-flex items-center gap-1 text-xs text-accent-500 font-medium">
          <AlertCircle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

const Select = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    options: { value: string; label: string }[];
    placeholder?: string;
  }
>(({ options, placeholder, className, ...rest }, ref) => (
  // Start on the placeholder. With no value the browser preselects the first
  // real option, so an untouched select would still submit an answer.
  <select
    ref={ref}
    defaultValue=""
    {...rest}
    className={cn(
      fieldClass,
      'appearance-none bg-no-repeat bg-[length:14px] bg-[right_14px_center] pr-10',
      className,
    )}
    style={{
      backgroundImage:
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%230f172a' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")",
      backgroundColor: 'white',
    }}
  >
    <option value="" disabled className="text-navy-950">
      {placeholder ?? 'Select…'}
    </option>
    {options.map((o) => (
      <option key={o.value} value={o.value} className="text-navy-950">
        {o.label}
      </option>
    ))}
  </select>
));
Select.displayName = 'Select';

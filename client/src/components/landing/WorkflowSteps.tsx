import React from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  Sliders,
  CreditCard,
  Store,
  ArrowRight,
} from 'lucide-react';

const steps = [
  {
    num: '01',
    icon: UploadCloud,
    title: 'Upload Document',
    description: 'Select your PDF from your phone or laptop.',
    iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
  },
  {
    num: '02',
    icon: Sliders,
    title: 'Set Print Options',
    description: 'Choose B&W or Color, sides, and copies with live pricing.',
    iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  },
  {
    num: '03',
    icon: CreditCard,
    title: 'Pay Online',
    description: 'Pay securely via UPI or card—no cash or counter queue.',
    iconBg: 'bg-violet-50 text-violet-600 border-violet-100',
  },
  {
    num: '04',
    icon: Store,
    title: 'Collect with Token',
    description: 'Show your 4-digit pickup number at the shop counter.',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
];

export const WorkflowSteps: React.FC = () => {
  return (
    <section id="how-it-works" className="py-12 sm:py-16 lg:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-xl mx-auto mb-8 sm:mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            How It Works
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Four quick steps from upload to counter pickup.
          </p>
        </div>

        {/* Steps Grid: compact horizontal rows on phone, 2x2 on tablet, 4-column flow on laptop */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="relative bg-slate-50/60 md:bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 lg:p-6 flex flex-row md:flex-col items-start gap-3.5 md:gap-0 shadow-2xs hover:border-blue-300 hover:shadow-md transition-all"
              >
                {/* Icon & Step Number */}
                <div className="flex-shrink-0 md:w-full md:flex md:items-center md:justify-between md:mb-4">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center ${step.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="hidden md:inline-block text-xs font-mono font-bold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
                    STEP {step.num}
                  </span>
                </div>

                {/* Title & Description */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 md:mb-1.5">
                    <span className="md:hidden text-[11px] font-mono font-bold text-blue-600">
                      {step.num}
                    </span>
                    <h3 className="text-base lg:text-lg font-bold text-slate-900">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>

                {/* Desktop Connector Arrow */}
                {idx < steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex absolute -right-[26px] top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white border border-slate-200 items-center justify-center shadow-xs"
                  >
                    <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Single Clean CTA */}
        <div className="mt-8 sm:mt-10 flex justify-center">
          <Link
            to="/login"
            id="workflow-start-print-btn"
            className="w-full sm:w-auto px-7 py-3.5 text-sm sm:text-base font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl shadow-sm hover:shadow-md transition-all inline-flex items-center justify-center gap-2"
          >
            <span>Start Printing Now</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};

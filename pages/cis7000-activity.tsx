import { useEffect, useState } from "react";
import Head from "next/head";
import Layout from "../components/layout";
import { instrumentSans } from "../lib/fonts";

// Google Apps Script web app that appends each submission to a Google Sheet.
// The script (not this page) maps the A-D labels to each chart's identity, so
// the page never reveals which chart is which.
const SUBMIT_ENDPOINT = "https://script.google.com/macros/s/AKfycby5NxjAtVAueqhMq3Mzd_wXL6tAKxR80Ms4akZUxLCmgabouTIwZGWxc7ScZig8hi8iPQ/exec";

const LABELS = ["A", "B", "C", "D"] as const;
type Label = (typeof LABELS)[number];

// Unlabeled entries are the demarcations between the named points.
const SCALE = [
  "Clearly Republican",
  "",
  "",
  "Neutral",
  "",
  "",
  "Clearly Democratic",
];

const SETS = [
  {
    key: "d1",
    dir: "/cis7000-activity/d1",
    reminder: "As a reminder, the environment and climate was 51 points more important to Democrats.",
  },
  {
    key: "d6",
    dir: "/cis7000-activity/d6",
    reminder: "As a reminder, immigration was 19 points more important to Republicans.",
  },
] as const;
type SetKey = (typeof SETS)[number]["key"];

type Placement = Record<Label, number | null>;
type Stage = "intro" | 0 | 1 | "done";

const emptyPlacement = (): Placement => ({ A: null, B: null, C: null, D: null });

const headingClass = `${instrumentSans.className} text-navy text-left leading-tight tracking-tight`;
const buttonBase =
  "whitespace-nowrap border-2 border-black px-5 py-1.5 text-[15px] transition-opacity duration-200 hover:opacity-80 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:opacity-30";
const buttonClass = `${buttonBase} bg-navy text-white`;
const backButtonClass = `${buttonBase} bg-white text-navy`;

export default function Cis7000Activity() {
  const [stage, setStage] = useState<Stage>("intro");
  const [userId, setUserId] = useState("");
  const [placements, setPlacements] = useState<Record<SetKey, Placement>>({
    d1: emptyPlacement(),
    d6: emptyPlacement(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start each step at the top of the page rather than where the last one was scrolled to
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    // Scale values are 1-7: 1 = Clearly Republican, 4 = Neutral, 7 = Clearly Democratic
    const toValues = (p: Placement) => Object.fromEntries(LABELS.map((l) => [l, p[l]! + 1]));
    const payload = {
      // Lets duplicate rows be spotted if someone retries after a network error
      submissionId: crypto.randomUUID(),
      userId: userId.trim(),
      submittedAt: new Date().toISOString(),
      d1: toValues(placements.d1),
      d6: toValues(placements.d6),
    };
    try {
      if (!SUBMIT_ENDPOINT) throw new Error("SUBMIT_ENDPOINT is not set");
      // A text/plain body keeps this a "simple" request, so the browser sends
      // it to Apps Script without a CORS preflight, which Apps Script can't answer
      const res = await fetch(SUBMIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.error);
      setStage("done");
    } catch (err) {
      console.error("Submission failed:", err);
      setError("Something went wrong submitting your response. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <Head>
        <title>Activity for CIS7000</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="px-8 md:px-16 pt-4 pb-8">
        {stage === "intro" && (
          <IntroStage userId={userId} setUserId={setUserId} onNext={() => setStage(0)} />
        )}

        {(stage === 0 || stage === 1) && (
          <SortStage
            key={stage}
            index={stage}
            dir={SETS[stage].dir}
            reminder={SETS[stage].reminder}
            placement={placements[SETS[stage].key]}
            setPlacement={(p) => setPlacements((prev) => ({ ...prev, [SETS[stage].key]: p }))}
            actionLabel={stage === 0 ? "Next →" : submitting ? "Submitting…" : "Submit"}
            onAction={stage === 0 ? () => setStage(1) : submit}
            onBack={stage === 1 ? () => setStage(0) : undefined}
            busy={submitting}
            error={stage === 1 ? error : null}
          />
        )}

        {stage === "done" && (
          <h1 className={`${headingClass} text-center text-[32px]`}>Thank you for participating!</h1>
        )}
      </div>
    </Layout>
  );
}

function IntroStage({
  userId,
  setUserId,
  onNext,
}: {
  userId: string;
  setUserId: (s: string) => void;
  onNext: () => void;
}) {
  const ready = userId.trim().length > 0;
  return (
    <div>
      <h1 className={`${headingClass} text-[32px]`}>Activity for CIS7000</h1>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onNext();
        }}
      >
        <label htmlFor="user-id" className="block text-[17px] font-extralight mb-2">
          User ID
        </label>
        <div className="flex flex-wrap gap-3">
          <input
            id="user-id"
            type="text"
            autoComplete="off"
            autoFocus
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full sm:w-72 border-2 border-black bg-white px-3 py-1.5 text-[16px] focus:outline-none focus:ring-2 focus:ring-navy/40"
          />
          <button type="submit" className={buttonClass} disabled={!ready}>
            Next &rarr;
          </button>
        </div>
      </form>
    </div>
  );
}

function SortStage({
  index,
  dir,
  reminder,
  placement,
  setPlacement,
  actionLabel,
  onAction,
  onBack,
  busy,
  error,
}: {
  index: number;
  dir: string;
  reminder: string;
  placement: Placement;
  setPlacement: (p: Placement) => void;
  actionLabel: string;
  onAction: () => void;
  onBack?: () => void;
  busy: boolean;
  error: string | null;
}) {
  // Click-to-place fallback for touch devices, where HTML drag and drop doesn't work
  const [selected, setSelected] = useState<Label | null>(null);
  const [hover, setHover] = useState<number | "tray" | null>(null);
  const [zoomed, setZoomed] = useState<Label | null>(null);

  const place = (label: Label, bucket: number | null) => {
    setPlacement({ ...placement, [label]: bucket });
    setSelected(null);
  };

  const allPlaced = LABELS.every((l) => placement[l] !== null);
  const unplaced = LABELS.filter((l) => placement[l] === null);

  const dropProps = (target: number | null) => {
    const id = target === null ? "tray" : target;
    return {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setHover(id);
      },
      onDragLeave: () => setHover((h) => (h === id ? null : h)),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setHover(null);
        const label = e.dataTransfer.getData("text/plain") as Label;
        if (LABELS.includes(label)) place(label, target);
      },
      onClick: () => selected && place(selected, target),
    };
  };

  const chip = (label: Label) => (
    <button
      key={label}
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", label);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => setHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        setSelected(selected === label ? null : label);
      }}
      aria-pressed={selected === label}
      aria-label={`Visualization ${label}`}
      className={`${instrumentSans.className} w-9 h-9 shrink-0 border-2 border-black text-[16px] cursor-grab active:cursor-grabbing transition-colors ${
        selected === label ? "bg-navy text-white" : "bg-white text-navy hover:bg-gray-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <p className="text-[13px] font-extralight uppercase tracking-wide">Part {index + 1} of 2</p>
      <h2 className={`${headingClass} text-[24px] mb-2`}>Place each visualization on the scale</h2>
      <p className="text-[17px] font-extralight mb-2">
        Drag each label (A&ndash;D) onto the scale below. More than one visualization can go in the same spot. Click an
        image to enlarge it.
      </p>
      <p className="text-[17px] font-normal mb-6">{reminder}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {LABELS.map((label) => (
          <figure key={label}>
            <figcaption
              className={`${instrumentSans.className} inline-block bg-navy text-white text-[15px] px-2.5 py-0.5 border-2 border-b-0 border-black`}
            >
              {label}
            </figcaption>
            <button
              type="button"
              className="block w-full border-2 border-black bg-white cursor-zoom-in"
              onClick={() => setZoomed(label)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${dir}/${label.toLowerCase()}.png`} alt={`Visualization ${label}`} className="w-full h-auto" />
            </button>
          </figure>
        ))}
      </div>

      {/* Tray of labels not yet placed */}
      <div
        {...dropProps(null)}
        className={`min-h-[56px] mb-6 p-2.5 border-2 border-dashed flex items-center gap-2 transition-colors ${
          hover === "tray" ? "border-navy bg-white/60" : "border-gray-400"
        }`}
      >
        {unplaced.length > 0 ? (
          <>
            <span className="text-[13px] font-extralight text-gray-500 px-1 mr-1">Labels:</span>
            {unplaced.map(chip)}
          </>
        ) : (
          <span className="text-[13px] font-extralight text-gray-500 px-1">All labels placed</span>
        )}
      </div>

      {/* Scale */}
      <div className="grid grid-cols-7">
        {SCALE.map((_, i) => (
          <div
            key={i}
            {...dropProps(i)}
            className={`min-h-[120px] mx-0.5 sm:mx-1 p-1 flex flex-col items-center justify-end gap-1.5 border-2 border-dashed transition-colors ${
              hover === i
                ? "border-navy bg-white/60"
                : selected
                ? "border-gray-500 bg-white/30 cursor-pointer"
                : "border-gray-300"
            }`}
          >
            {LABELS.filter((l) => placement[l] === i).map(chip)}
          </div>
        ))}
      </div>
      <div className="relative grid grid-cols-7 mt-2">
        <div className="absolute left-[7.14%] right-[7.14%] top-0 border-t-2 border-black" />
        {SCALE.map((name, i) => (
          <div key={i} className="flex flex-col items-center">
            <div className={`border-l-2 border-black ${name ? "h-4" : "h-2.5"}`} />
            <span className="mt-1.5 text-[12px] sm:text-[14px] font-extralight text-center leading-tight">{name}</span>
          </div>
        ))}
      </div>

      <div className="mt-10 flex items-center gap-4">
        {onBack && (
          <button className={backButtonClass} onClick={onBack} disabled={busy}>
            &larr; Back
          </button>
        )}
        <div className="ml-auto flex items-center gap-4">
          {error && <p className="text-[14px] text-red-700">{error}</p>}
          {!allPlaced && (
            <p className="text-[13px] font-extralight text-gray-500 text-right">Place all four labels to continue.</p>
          )}
          <button className={buttonClass} onClick={onAction} disabled={!allPlaced || busy}>
            {actionLabel}
          </button>
        </div>
      </div>

      {zoomed && <Lightbox src={`${dir}/${zoomed.toLowerCase()}.png`} label={zoomed} onClose={() => setZoomed(null)} />}
    </div>
  );
}

function Lightbox({ src, label, onClose }: { src: string; label: Label; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 cursor-zoom-out"
      onClick={onClose}
      role="dialog"
      aria-label={`Visualization ${label}, enlarged`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`Visualization ${label}`} className="max-w-full max-h-full border-2 border-black bg-white" />
    </div>
  );
}

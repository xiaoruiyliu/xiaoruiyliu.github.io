import { useMemo, useState } from "react";
import Head from "next/head";
import Layout from "../components/layout";
import Lightbox from "../components/lightbox";
import { instrumentSans } from "../lib/fonts";

// NOTE: this page reveals which chart was made for which identity. Don't
// publish it until participants have finished the activity.

const IDENTITIES = [
  { key: "republican", name: "Republican" },
  { key: "military_veteran", name: "Veteran" },
  { key: "lesbian_woman", name: "Lesbian woman" },
  { key: "democrat", name: "Democrat" },
] as const;
type IdentityKey = (typeof IDENTITIES)[number]["key"];

// Which on-page label (and so which image file) each identity's chart had
const DOMAINS = [
  {
    key: "D1",
    title: "Climate",
    dir: "/cis7000-activity/d1",
    letters: { republican: "C", military_veteran: "A", lesbian_woman: "D", democrat: "B" },
  },
  {
    key: "D6",
    title: "Immigration",
    dir: "/cis7000-activity/d6",
    letters: { republican: "A", military_veteran: "D", lesbian_woman: "B", democrat: "C" },
  },
] as const satisfies readonly { key: string; title: string; dir: string; letters: Record<IdentityKey, string> }[];

type Stat = { name: string; mean: number; sd: number; n: number };
// ratings[domain][identity] = every 1-7 value given to that chart
type Ratings = Record<string, Partial<Record<IdentityKey, number[]>>>;

const headingClass = `${instrumentSans.className} text-navy text-left leading-tight tracking-tight`;
const buttonBase =
  "whitespace-nowrap border-2 border-black px-4 py-1 text-[15px] transition-opacity duration-200 hover:opacity-80";
const NAVY = "#22407A";
// Section background (white/40 over the page's center-bg), used for halos and dot rings
const SURFACE = "#F0F1EB";

// ---------- CSV ----------

// Minimal RFC 4180 parser: handles quoted fields, escaped quotes, CRLF
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function readRatings(text: string): { ratings: Ratings; responses: number; duplicates: number } {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) throw new Error("The file is empty.");

  // Image columns look like "D1-democrat-r2"
  const columns = header.flatMap((h, i) => {
    const m = h.trim().match(/^(D\d+)-([a-z_]+)-r\d+$/i);
    const identity = m && IDENTITIES.find((id) => id.key === m[2].toLowerCase());
    return m && identity ? [{ i, domain: m[1].toUpperCase(), identity: identity.key }] : [];
  });
  if (columns.length === 0) {
    throw new Error("No image columns found. Expected headers like \"D1-democrat-r2\".");
  }

  // A retry after a network error can record the same submission twice
  const idCol = header.findIndex((h) => h.trim() === "submission_id");
  const seen = new Set<string>();
  let duplicates = 0;
  let responses = 0;

  const ratings: Ratings = {};
  for (const row of rows) {
    const id = idCol >= 0 ? row[idCol]?.trim() : "";
    if (id) {
      if (seen.has(id)) {
        duplicates++;
        continue;
      }
      seen.add(id);
    }
    responses++;
    for (const { i, domain, identity } of columns) {
      const v = Number(row[i]);
      if (!Number.isFinite(v) || v < 1 || v > 7) continue;
      ((ratings[domain] ??= {})[identity] ??= []).push(v);
    }
  }
  return { ratings, responses, duplicates };
}

function stat(name: string, values: number[]): Stat | null {
  const n = values.length;
  if (n === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : 0;
  return { name, mean, sd, n };
}

// ---------- Page ----------

export default function Cis7000ActivityAnalysis() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [data, setData] = useState<ReturnType<typeof readRatings> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    try {
      setData(readRatings(await file.text()));
      setError(null);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const stats = useMemo(() => {
    if (!data) return null;
    const byDomain = Object.fromEntries(
      DOMAINS.map((d) => [
        d.key,
        IDENTITIES.flatMap((id) => {
          const s = stat(id.name, data.ratings[d.key]?.[id.key] ?? []);
          return s ? [s] : [];
        }),
      ])
    );
    // Aggregate pools every rating an identity's charts got, across domains
    const aggregate = IDENTITIES.flatMap((id) => {
      const s = stat(
        id.name,
        DOMAINS.flatMap((d) => data.ratings[d.key]?.[id.key] ?? [])
      );
      return s ? [s] : [];
    });
    return { byDomain, aggregate };
  }, [data]);

  return (
    <Layout>
      <Head>
        <title>CIS7000 Activity Results</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="px-8 md:px-16 pt-4 pb-8">
        <h1 className={`${headingClass} text-[32px]`}>Activity for CIS7000: Results</h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className={`${buttonBase} bg-navy text-white cursor-pointer`}>
            {data ? "Load a different CSV" : "Load responses CSV"}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {fileName && (
            <span className="text-[14px] font-extralight">
              {fileName}
              {data && (
                <>
                  {" "}
                  &middot; {data.responses} response{data.responses === 1 ? "" : "s"}
                  {data.duplicates > 0 && ` (${data.duplicates} duplicate${data.duplicates === 1 ? "" : "s"} skipped)`}
                </>
              )}
            </span>
          )}
        </div>
        {error && <p className="mt-3 text-[14px] text-red-700">{error}</p>}

        {stats && (
          <div className="mt-8 flex flex-col gap-4">
            {DOMAINS.map((d) => (
              <Collapsible key={d.key} title={`${d.title} (${d.key})`}>
                <DomainSection domain={d} stats={stats.byDomain[d.key]} />
              </Collapsible>
            ))}
            <Collapsible title="Aggregate">
              <p className="text-[15px] font-extralight mb-4">
                Mean rating across both domains for each identity&rsquo;s charts.
              </p>
              <ResultsChart stats={stats.aggregate} />
            </Collapsible>
          </div>
        )}
      </div>
    </Layout>
  );
}

function Collapsible({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-2 border-black bg-white/40">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/60 transition-colors"
      >
        <span className={`text-navy text-[14px] transition-transform ${open ? "rotate-90" : ""}`}>&#9654;</span>
        <h2 className={`${headingClass} text-[22px]`}>{title}</h2>
      </button>
      {open && <div className="px-4 pb-5 pt-2 border-t-2 border-black">{children}</div>}
    </section>
  );
}

function RevealButton({ shown, onClick, label }: { shown: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${buttonBase} ${shown ? "bg-white text-navy" : "bg-navy text-white"}`}
    >
      {shown ? `Hide ${label}` : `Reveal ${label}`}
    </button>
  );
}

function DomainSection({ domain, stats }: { domain: (typeof DOMAINS)[number]; stats: Stat[] }) {
  const [showIdentities, setShowIdentities] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null);

  return (
    <div>
      <RevealButton shown={showIdentities} onClick={() => setShowIdentities(!showIdentities)} label="identities" />
      {showIdentities && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {IDENTITIES.map((id) => {
            const letter = domain.letters[id.key];
            const src = `${domain.dir}/${letter.toLowerCase()}.png`;
            const alt = `${domain.title} chart made for ${id.name} (shown as ${letter})`;
            return (
              <figure key={id.key}>
                <button
                  type="button"
                  className="block w-full border-2 border-black bg-white cursor-zoom-in"
                  onClick={() => setZoomed({ src, alt })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={alt} className="w-full h-auto" />
                </button>
                <figcaption className="mt-1.5 text-center leading-tight">
                  <span className={`${instrumentSans.className} text-navy text-[16px]`}>{id.name}</span>
                  <span className="block text-[12px] font-extralight text-gray-600">shown as {letter}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <RevealButton shown={showResults} onClick={() => setShowResults(!showResults)} label="mean ratings" />
        {showResults && (
          <div className="mt-4">
            <ResultsChart stats={stats} />
          </div>
        )}
      </div>

      {zoomed && <Lightbox src={zoomed.src} alt={zoomed.alt} onClose={() => setZoomed(null)} />}
    </div>
  );
}

// ---------- Chart ----------

const W = 720;
const PAD_X = 70;
const ROW_H = 24;
const SCALE_NAMES: Record<number, string> = { 1: "Clearly Republican", 4: "Neutral", 7: "Clearly Democratic" };
const x = (v: number) => PAD_X + ((v - 1) / 6) * (W - 2 * PAD_X);

function ResultsChart({ stats }: { stats: Stat[] }) {
  const [hover, setHover] = useState<number | null>(null);

  if (stats.length === 0) {
    return <p className="text-[15px] font-extralight">No ratings for these charts in this file.</p>;
  }

  // Stack labels into rows so close means don't overlap: each label takes the
  // lowest row (nearest the line) whose previous label it clears
  const order = stats.map((s, i) => i).sort((a, b) => stats[a].mean - stats[b].mean);
  const rowRight: number[] = [];
  const rowOf: number[] = [];
  for (const i of order) {
    const half = (stats[i].name.length * 8 + 12) / 2;
    const left = x(stats[i].mean) - half;
    let r = rowRight.findIndex((right) => right < left);
    if (r === -1) r = rowRight.length;
    rowRight[r] = x(stats[i].mean) + half;
    rowOf[i] = r;
  }
  const rows = rowRight.length;
  const axisY = 12 + rows * ROW_H + 14;
  const H = axisY + 58;
  const labelY = (i: number) => axisY - 14 - rowOf[i] * ROW_H;
  const hovered = hover !== null ? stats[hover] : null;

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Mean rating of each chart on the 1 to 7 scale">
          {/* axis */}
          <line x1={x(1)} x2={x(7)} y1={axisY} y2={axisY} stroke="#000" strokeWidth={2} />
          {[1, 2, 3, 4, 5, 6, 7].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={axisY} y2={axisY + (SCALE_NAMES[v] ? 10 : 6)} stroke="#000" strokeWidth={2} />
              <text x={x(v)} y={axisY + 24} textAnchor="middle" fontSize={12} fill="#6b7280" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v}
              </text>
              {SCALE_NAMES[v] && (
                <text x={x(v)} y={axisY + 44} textAnchor="middle" fontSize={14} fontWeight={300} fill="#000">
                  {SCALE_NAMES[v]}
                </text>
              )}
            </g>
          ))}

          {/* Drawn in layers so a leader line never crosses a label: lines,
              then haloed labels, then the dots on top */}
          {stats.map((s, i) => (
            <line
              key={s.name}
              x1={x(s.mean)}
              x2={x(s.mean)}
              y1={labelY(i) + 4}
              y2={axisY - 8}
              stroke="#9ca3af"
              strokeWidth={1}
            />
          ))}
          {stats.map((s, i) => (
            <text
              key={s.name}
              x={x(s.mean)}
              y={labelY(i)}
              textAnchor="middle"
              fontSize={14}
              fill="#000"
              fontWeight={hover === i ? 600 : 400}
              stroke={SURFACE}
              strokeWidth={5}
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {s.name}
            </text>
          ))}
          {stats.map((s, i) => (
            <g
              key={s.name}
              tabIndex={0}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="outline-none"
            >
              <circle cx={x(s.mean)} cy={axisY} r={7} fill={NAVY} stroke={SURFACE} strokeWidth={2} />
              {/* larger invisible hit area */}
              <circle cx={x(s.mean)} cy={axisY} r={14} fill="transparent" />
            </g>
          ))}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 bg-white border-2 border-black px-2.5 py-1.5 text-[13px] leading-snug whitespace-nowrap"
            style={{ left: `${(x(hovered.mean) / W) * 100}%`, top: `${((axisY + 14) / H) * 100}%` }}
          >
            <div className={`${instrumentSans.className} text-navy`}>{hovered.name}</div>
            <div style={{ fontVariantNumeric: "tabular-nums" }}>
              Mean {hovered.mean.toFixed(2)} &middot; SD {hovered.sd.toFixed(2)} &middot; n = {hovered.n}
            </div>
          </div>
        )}
      </div>

      <table className="mt-3 text-[14px] font-extralight" style={{ fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr className="text-left text-gray-600">
            <th className="font-normal pr-6">Identity</th>
            <th className="font-normal pr-6 text-right">Mean</th>
            <th className="font-normal pr-6 text-right">SD</th>
            <th className="font-normal text-right">n</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.name}>
              <td className="pr-6">{s.name}</td>
              <td className="pr-6 text-right">{s.mean.toFixed(2)}</td>
              <td className="pr-6 text-right">{s.sd.toFixed(2)}</td>
              <td className="text-right">{s.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

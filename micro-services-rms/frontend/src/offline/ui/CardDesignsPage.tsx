import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, CloudOff, Info, Plus, Trash2 } from "lucide-react";
import {
  COLUMN_KINDS,
  DETAIL_FIELDS,
  STARTER_DESIGNS,
  copyDesign,
  designForClass,
  newDesignId,
  type CardDesign,
  type ColumnKind,
  type DetailField,
} from "../engine/cardDesign";
import { computeResults } from "../engine/computeResults";
import type { ClassResult } from "../engine/types";
import { buildReportCardsPdf } from "../pdf/reportCardPdf";
import { getAccountBatches, getClassResults, getDesigns, getRoster, type SchoolProfile } from "../storage/db";
import { pullCardDesigns, pushCardDesigns } from "../storage/k12";
import { cardContext } from "./generation";
import "./rms-forms.css";

/**
 * #/designs: the school's report card designs. A design is assigned to classes by name, edited
 * here with a live preview of a real student (from the latest batch) and saved to ParaLearn so
 * every device prints the same card. Changes are kept in this browser first, so nothing is lost
 * offline; they go to ParaLearn when it can be reached.
 */

interface Props {
  subdomain: string;
  ownerKey: string;
  profile: SchoolProfile;
  /** Called with the saved list, so cards made from now on use it */
  onDesignsChange: (designs: CardDesign[]) => void;
}

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "local"; error: string };

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

/** A sample class for the preview when the school has no batch yet */
function sampleClass(className: string, design: CardDesign | null): ClassResult {
  const subjects = design?.table.subjects?.length ? design.table.subjects : ["English Language", "Mathematics", "Basic Science", "Social Studies", "Civic Education", "Computer Studies", "Agricultural Science", "Christian Religious Studies"];
  // A design with its own sheet headings previews those; "(10)" in a heading is what it's out of
  const cols = design?.table.sheetColumns;
  const labels = cols?.map((c) => c.key) ?? ["1st CA", "2nd CA", "Exam"];
  const maxes = cols?.map((c) => Number(c.label.match(/\((\d+)\)/)?.[1]) || 20) ?? [20, 20, 60];
  const names = ["Adaeze Okafor", "Chinedu Eze", "Blessing Amadi", "Tobi Adeyemi", "Ngozi Nwosu"];
  const students = names.map((name, i) => ({
    row: i + 3,
    serial: i + 1,
    name,
    admissionNo: `00${i + 1}`,
    scores: Object.fromEntries(subjects.map((s, k) => [s, Object.fromEntries(labels.map((l, j) => [l, Math.round(maxes[j] * (0.5 + (((i + 1) * (k + 3) * (j + 2)) % 47) / 100))]))])),
  }));
  const res = computeResults({
    classes: [{ name: className, subjects: subjects.map((name) => ({ name, components: labels.map((l) => ({ key: l, label: l })) })), students }],
    teacherRecords: [],
    issues: [],
  });
  return res.classes[0];
}

export function CardDesignsPage({ subdomain, ownerKey, profile, onDesignsChange }: Props) {
  const [designs, setDesigns] = useState<CardDesign[]>(profile.cardDesigns ?? []);
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState<string | null>(designs[0]?.id ?? null);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [classNames, setClassNames] = useState<string[]>([]);
  const [batchClasses, setBatchClasses] = useState<ClassResult[]>([]);
  const [previewClass, setPreviewClass] = useState<string>("");
  const [studentIdx, setStudentIdx] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  // Set on the first edit: a slow load from ParaLearn must never replace what the user is typing
  const touched = useRef(false);

  // Load: this browser's copy, then ParaLearn's (unless there are unsaved changes here)
  useEffect(() => {
    let live = true;
    getDesigns(subdomain).then((d) => {
      if (!live || touched.current) return;
      setDesigns(d.designs);
      setDirty(d.dirty);
      setSelected((s) => s ?? d.designs[0]?.id ?? null);
      if (d.dirty) setSave({ kind: "local", error: "Saved in this browser only. Save again when you're online." });
    });
    pullCardDesigns(subdomain)
      .then((d) => {
        if (!live || !d || d.dirty || touched.current) return;
        setDesigns(d.designs);
        setSelected((s) => (s && d.designs.some((x) => x.id === s) ? s : d.designs[0]?.id ?? null));
        onDesignsChange(d.designs);
      })
      .catch(() => undefined);
    // Class names: the roster from ParaLearn and the latest batch
    (async () => {
      const roster = await getRoster(ownerKey);
      const batches = await getAccountBatches(ownerKey);
      const latest = batches.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      const classes = latest ? await getClassResults(latest.id, ownerKey) : [];
      if (!live) return;
      setBatchClasses(classes);
      const names = [...new Set([...(roster?.classes ?? []).map((c) => c.className), ...classes.map((c) => c.name)])];
      names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      setClassNames(names);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subdomain, ownerKey]);

  const design = designs.find((d) => d.id === selected) ?? null;

  const update = (patch: (d: CardDesign) => CardDesign) => {
    if (!design) return;
    touched.current = true;
    setDesigns((list) => list.map((d) => (d.id === design.id ? patch(d) : d)));
    setDirty(true);
    setSave({ kind: "idle" });
  };

  const addFrom = (starter: CardDesign) => {
    touched.current = true;
    const id = newDesignId(designs, starter.name);
    const fresh = copyDesign(starter, id);
    // A level already used by another design would be ambiguous; start the copy with none
    const used = new Set(designs.flatMap((d) => d.levels.map((l) => l.toUpperCase())));
    fresh.levels = fresh.levels.filter((l) => !used.has(l.toUpperCase()));
    setDesigns((list) => [...list, fresh]);
    setSelected(id);
    setDirty(true);
  };

  const remove = () => {
    if (!design) return;
    if (!window.confirm(`Delete the "${design.name}" design? Its classes go back to the ParaLearn card. Cards already printed are not affected.`)) return;
    touched.current = true;
    const rest = designs.filter((d) => d.id !== design.id);
    setDesigns(rest);
    setSelected(rest[0]?.id ?? null);
    setDirty(true);
  };

  const saveAll = async () => {
    setSave({ kind: "saving" });
    const res = await pushCardDesigns(subdomain, designs);
    setDesigns(res.stored.designs);
    onDesignsChange(res.stored.designs);
    if (res.sent) {
      setDirty(false);
      setSave({ kind: "saved" });
    } else {
      setSave({ kind: "local", error: `Saved in this browser only. ${res.error ?? ""}`.trim() });
    }
  };

  // ── Preview: a real student when the latest batch has the class, otherwise a sample ──
  const previewNames = design ? classNames.filter((n) => designForClass(designs, n)?.id === design.id) : [];
  const previewName = previewNames.includes(previewClass) ? previewClass : previewNames[0] ?? design?.levels[0]?.replace(/\*/g, " 1").trim() ?? "Class";
  const cls = useMemo(() => batchClasses.find((c) => c.name === previewName) ?? sampleClass(previewName, design), [batchClasses, previewName, design]);
  const student = cls.students[Math.min(studentIdx, cls.students.length - 1)];
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (!design || !student) return;
    let created: string | null = null;
    let cancelled = false;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // Only this design, applied to the preview class whatever its levels say
      const ctx = { ...cardContext(profile, { term: "First Term", session: "2026/2027" }), designs: [{ ...design, levels: ["*"] }] };
      buildReportCardsPdf([student], cls, ctx).then((pdf) => {
        if (cancelled) return;
        created = URL.createObjectURL(new Blob([pdf as BlobPart], { type: "application/pdf" }));
        setUrl(created);
      });
    }, 350);
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [design, student, cls, profile]);

  const unassigned = classNames.filter((n) => !designForClass(designs, n));

  return (
    <div className="rms-pf rms-designs">
      <div className="rms-pf-form">
        <section className="rms-pf-section" aria-labelledby="ds-list">
          <header>
            <h2 id="ds-list">Your designs</h2>
            <p>Each class prints with the design whose classes match its name. Classes with no design get the ParaLearn card.</p>
          </header>
          <div className="rms-pf-fields">
          <div className="rms-ds-list" role="tablist" aria-label="Designs">
            {designs.map((d) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={d.id === selected}
                className={`rms-ds-chip ${d.id === selected ? "is-on" : ""}`}
                onClick={() => setSelected(d.id)}>
                <strong>{d.name}</strong>
                <span>{d.version ? `Version ${d.version}` : "Not saved yet"}</span>
              </button>
            ))}
          </div>
          <div className="rms-ds-add">
            <span>Add a design from:</span>
            {STARTER_DESIGNS.map((s) => (
              <button key={s.id} type="button" className="rms-button small quiet" onClick={() => addFrom(s)}>
                <Plus size={14} aria-hidden /> {s.name}
              </button>
            ))}
            {design && (
              <button type="button" className="rms-button small quiet" onClick={() => addFrom(design)}>
                <Plus size={14} aria-hidden /> Copy of {design.name}
              </button>
            )}
          </div>
          {classNames.length > 0 && (
            <details className="rms-ds-classes">
              <summary>Which card each class gets ({classNames.length} classes)</summary>
              <ul>
                {classNames.map((n) => {
                  const d = designForClass(designs, n);
                  return (
                    <li key={n}>
                      <span>{n}</span>
                      <span className={d ? "" : "is-muted"}>{d ? d.name : "ParaLearn card"}</span>
                    </li>
                  );
                })}
              </ul>
              {unassigned.length > 0 && designs.length > 0 && (
                <p className="rms-pf-note is-info">
                  <Info size={15} aria-hidden /> {unassigned.length} class{unassigned.length === 1 ? "" : "es"} match no design.
                </p>
              )}
            </details>
          )}
          </div>
        </section>

        {design ? (
          <>
            <section className="rms-pf-section" aria-labelledby="ds-who">
              <header>
                <h2 id="ds-who">Name and classes</h2>
                <p>
                  One class name or pattern per line. <code>*</code> matches anything: <code>GRADE*</code> covers Grade 1 to Grade 5, <code>JSS*</code> covers
                  JSS 1A.
                </p>
              </header>
              <div className="rms-pf-fields">
                <label className="rms-field">
                  Design name
                  <input className="rms-input" value={design.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
                </label>
                <label className="rms-field">
                  Classes
                  <textarea
                    className="rms-input"
                    rows={4}
                    value={design.levels.join("\n")}
                    onChange={(e) => update((d) => ({ ...d, levels: e.target.value.split("\n").map((l) => l.trimStart()) }))}
                    onBlur={() => update((d) => ({ ...d, levels: lines(d.levels.join("\n")) }))}
                  />
                </label>
                {previewNames.length > 0 && <small>Matches: {previewNames.join(", ")}</small>}
              </div>
            </section>

            <section className="rms-pf-section" aria-labelledby="ds-head">
              <header>
                <h2 id="ds-head">Header</h2>
                <p>The school name, logo and address come from the school profile.</p>
              </header>
              <div className="rms-pf-fields">
                <label className="rms-field">
                  <span>
                    Lines under the address <small>One per line</small>
                  </span>
                  <textarea
                    className="rms-input"
                    rows={2}
                    value={design.header.lines.join("\n")}
                    onChange={(e) => update((d) => ({ ...d, header: { ...d.header, lines: e.target.value.split("\n") } }))}
                  />
                </label>
                <label className="rms-field">
                  Boxed title
                  <input className="rms-input" value={design.header.banner} onChange={(e) => update((d) => ({ ...d, header: { ...d.header, banner: e.target.value } }))} />
                </label>
              </div>
            </section>

            <section className="rms-pf-section" aria-labelledby="ds-details">
              <header>
                <h2 id="ds-details">Student details</h2>
                <p>Tick what to show and write each label as the school wants it. Sex prints as a line to fill in.</p>
              </header>
              <OrderedPicker
                all={DETAIL_FIELDS.map((f) => ({ key: f.field, label: f.label }))}
                chosen={design.details.map((d) => ({ key: d.field, label: d.label }))}
                onChange={(list) => update((d) => ({ ...d, details: list.map((x) => ({ field: x.key as DetailField, label: x.label })) }))}
              />
            </section>

            <section className="rms-pf-section" aria-labelledby="ds-table">
              <header>
                <h2 id="ds-table">Subject table</h2>
                <p>Score headings go in sheet order: the first score column gets the first heading.</p>
              </header>
              <div className="rms-pf-fields">
                <div className="rms-pf-pair">
                  <label className="rms-field">
                    Subject column heading
                    <input
                      className="rms-input"
                      value={design.table.subjectLabel}
                      onChange={(e) => update((d) => ({ ...d, table: { ...d.table, subjectLabel: e.target.value } }))}
                    />
                  </label>
                  <label className="rms-check">
                    <input
                      type="checkbox"
                      checked={design.table.numbered}
                      onChange={(e) => update((d) => ({ ...d, table: { ...d.table, numbered: e.target.checked } }))}
                    />
                    Number the subjects
                  </label>
                </div>
                <div className="rms-ds-rows">
                  {design.table.scoreLabels.map((l, i) => (
                    <div key={i} className="rms-ds-row">
                      <span className="rms-num">Score {i + 1}</span>
                      <input
                        className="rms-input"
                        aria-label={`Score ${i + 1} heading`}
                        value={l.label}
                        onChange={(e) => update((d) => ({ ...d, table: { ...d.table, scoreLabels: d.table.scoreLabels.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) } }))}
                      />
                      <input
                        className="rms-input"
                        aria-label={`Score ${i + 1} second line`}
                        placeholder="e.g. 20 Marks"
                        value={l.sub ?? ""}
                        onChange={(e) => update((d) => ({ ...d, table: { ...d.table, scoreLabels: d.table.scoreLabels.map((x, j) => (j === i ? { ...x, sub: e.target.value } : x)) } }))}
                      />
                      <button
                        type="button"
                        className="rms-button small quiet"
                        aria-label={`Remove score ${i + 1} heading`}
                        onClick={() => update((d) => ({ ...d, table: { ...d.table, scoreLabels: d.table.scoreLabels.filter((_, j) => j !== i) } }))}>
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="rms-button small quiet"
                    onClick={() => update((d) => ({ ...d, table: { ...d.table, scoreLabels: [...d.table.scoreLabels, { label: "", sub: "" }] } }))}>
                    <Plus size={14} aria-hidden /> Score heading
                  </button>
                </div>
                {design.table.subjects && (
                  <label className="rms-field">
                    <span>
                      Subjects <small>One per line, in card order. Score sheets use these when ParaLearn has no subjects for a class.</small>
                    </span>
                    <textarea
                      className="rms-input"
                      rows={Math.min(12, Math.max(4, design.table.subjects.length))}
                      value={design.table.subjects.join("\n")}
                      onChange={(e) => update((d) => ({ ...d, table: { ...d.table, subjects: e.target.value.split("\n") } }))}
                    />
                  </label>
                )}
                <h3 className="rms-ds-sub">Columns</h3>
                <OrderedPicker
                  all={COLUMN_KINDS.map((c) => ({ key: c.kind, label: c.label }))}
                  chosen={design.table.columns.map((c) => ({ key: c.kind, label: c.label, sub: c.sub }))}
                  withSub
                  fixedLabel={(k) => k === "scores"}
                  onChange={(list) => update((d) => ({ ...d, table: { ...d.table, columns: list.map((x) => ({ kind: x.key as ColumnKind, label: x.label, sub: x.sub || undefined })) } }))}
                />
              </div>
            </section>

            <section className="rms-pf-section" aria-labelledby="ds-traits">
              <header>
                <h2 id="ds-traits">Behaviour and skills</h2>
                <p>
                  Ratings come from the Teacher Data tab when a column has the trait&apos;s name. Traits without a rating print empty boxes to tick by hand.
                </p>
              </header>
              <div className="rms-pf-fields">
                <div className="rms-pf-pair">
                  <label className="rms-field">
                    Where
                    <select
                      className="rms-input"
                      value={design.traits.placement}
                      onChange={(e) => update((d) => ({ ...d, traits: { ...d.traits, placement: e.target.value as "below" | "side" } }))}>
                      <option value="below">Below the subject table</option>
                      <option value="side">First list beside the table</option>
                    </select>
                  </label>
                  <label className="rms-field">
                    Rating columns, best first
                    <input
                      className="rms-input"
                      value={design.traits.scale.join(", ")}
                      onChange={(e) => {
                        const scale = e.target.value.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 10).slice(0, 6);
                        if (scale.length) update((d) => ({ ...d, traits: { ...d.traits, scale } }));
                      }}
                    />
                  </label>
                </div>
                {design.traits.sections.map((s, i) => (
                  <div key={i} className="rms-ds-trait">
                    <div className="rms-ds-row">
                      <input
                        className="rms-input"
                        aria-label={`List ${i + 1} title`}
                        value={s.title}
                        onChange={(e) => update((d) => ({ ...d, traits: { ...d.traits, sections: d.traits.sections.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) } }))}
                      />
                      <button
                        type="button"
                        className="rms-button small quiet"
                        aria-label={`Remove list ${i + 1}`}
                        onClick={() => update((d) => ({ ...d, traits: { ...d.traits, sections: d.traits.sections.filter((_, j) => j !== i) } }))}>
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                    <textarea
                      className="rms-input"
                      rows={Math.min(8, Math.max(3, s.traits.length))}
                      aria-label={`${s.title || `List ${i + 1}`}: one trait per line`}
                      value={s.traits.join("\n")}
                      onChange={(e) => update((d) => ({ ...d, traits: { ...d.traits, sections: d.traits.sections.map((x, j) => (j === i ? { ...x, traits: e.target.value.split("\n") } : x)) } }))}
                    />
                  </div>
                ))}
                {design.traits.sections.length < 4 && (
                  <button
                    type="button"
                    className="rms-button small quiet"
                    onClick={() => update((d) => ({ ...d, traits: { ...d.traits, sections: [...d.traits.sections, { title: "", traits: [] }] } }))}>
                    <Plus size={14} aria-hidden /> Trait list
                  </button>
                )}
                <label className="rms-field">
                  <span>
                    Key to ratings <small>One per line</small>
                  </span>
                  <textarea
                    className="rms-input"
                    rows={4}
                    value={design.traits.key.join("\n")}
                    onChange={(e) => update((d) => ({ ...d, traits: { ...d.traits, key: e.target.value.split("\n") } }))}
                  />
                </label>
              </div>
            </section>

            <section className="rms-pf-section" aria-labelledby="ds-remarks">
              <header>
                <h2 id="ds-remarks">Remarks, stamp and grades</h2>
                <p>Untick &ldquo;automatic&rdquo; to leave a line to write on when the sheet has no comment.</p>
              </header>
              <div className="rms-pf-fields">
                <div className="rms-pf-pair">
                  <label className="rms-field">
                    Teacher&apos;s remark label
                    <input className="rms-input" value={design.remarks.teacherLabel} onChange={(e) => update((d) => ({ ...d, remarks: { ...d.remarks, teacherLabel: e.target.value } }))} />
                  </label>
                  <label className="rms-check">
                    <input type="checkbox" checked={design.remarks.autoTeacher} onChange={(e) => update((d) => ({ ...d, remarks: { ...d.remarks, autoTeacher: e.target.checked } }))} />
                    Automatic comment
                  </label>
                </div>
                <div className="rms-pf-pair">
                  <label className="rms-field">
                    Head&apos;s remark label
                    <input className="rms-input" value={design.remarks.headLabel} onChange={(e) => update((d) => ({ ...d, remarks: { ...d.remarks, headLabel: e.target.value } }))} />
                  </label>
                  <label className="rms-check">
                    <input type="checkbox" checked={design.remarks.autoHead} onChange={(e) => update((d) => ({ ...d, remarks: { ...d.remarks, autoHead: e.target.checked } }))} />
                    Automatic comment
                  </label>
                </div>
                <div className="rms-pf-pair">
                  <label className="rms-field">
                    Stamp label
                    <input className="rms-input" value={design.footer.stampLabel} onChange={(e) => update((d) => ({ ...d, footer: { ...d.footer, stampLabel: e.target.value } }))} />
                  </label>
                  <label className="rms-field">
                    Date label
                    <input className="rms-input" value={design.footer.dateLabel} onChange={(e) => update((d) => ({ ...d, footer: { ...d.footer, dateLabel: e.target.value } }))} />
                  </label>
                </div>
                <h3 className="rms-ds-sub">Grades for these classes</h3>
                <p className="rms-ds-hint">Lowest score for each grade. Leave the list empty to use the usual bands (A 70 and above … F below 40).</p>
                <div className="rms-ds-rows">
                  {design.grading.map((b, i) => (
                    <div key={i} className="rms-ds-row">
                      <input
                        className="rms-input rms-ds-narrow"
                        aria-label={`Grade ${i + 1}`}
                        value={b.grade}
                        onChange={(e) => update((d) => ({ ...d, grading: d.grading.map((x, j) => (j === i ? { ...x, grade: e.target.value.slice(0, 4) } : x)) }))}
                      />
                      <input
                        className="rms-input rms-ds-narrow"
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`Lowest score for grade ${b.grade}`}
                        value={b.min}
                        onChange={(e) => update((d) => ({ ...d, grading: d.grading.map((x, j) => (j === i ? { ...x, min: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : x)) }))}
                      />
                      <input
                        className="rms-input"
                        aria-label={`Remark for grade ${b.grade}`}
                        value={b.remark}
                        onChange={(e) => update((d) => ({ ...d, grading: d.grading.map((x, j) => (j === i ? { ...x, remark: e.target.value } : x)) }))}
                      />
                      <button type="button" className="rms-button small quiet" aria-label={`Remove grade ${b.grade}`} onClick={() => update((d) => ({ ...d, grading: d.grading.filter((_, j) => j !== i) }))}>
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="rms-button small quiet" onClick={() => update((d) => ({ ...d, grading: [...d.grading, { grade: "", min: 0, remark: "" }] }))}>
                    <Plus size={14} aria-hidden /> Grade
                  </button>
                </div>
              </div>
            </section>

            <div className="rms-pf-actions rms-ds-actions">
              <button type="button" className="rms-button primary" disabled={save.kind === "saving" || (!dirty && save.kind !== "local")} onClick={saveAll}>
                {save.kind === "saving" ? "Saving…" : "Save designs"}
              </button>
              <button type="button" className="rms-button quiet danger" onClick={remove}>
                Delete this design
              </button>
              <span role="status" className="rms-ds-status">
                {save.kind === "saved" && (
                  <>
                    <Check size={15} aria-hidden /> Saved to ParaLearn. New cards use it.
                  </>
                )}
                {save.kind === "local" && (
                  <>
                    <CloudOff size={15} aria-hidden /> {save.error}
                  </>
                )}
                {save.kind === "idle" && dirty && "Unsaved changes"}
              </span>
            </div>
          </>
        ) : (
          <p className="rms-pf-intro">
            <Info size={16} aria-hidden />
            <span>No designs yet, so every class prints the ParaLearn card. Add one from a starter above, then change it to match your school&apos;s card.</span>
          </p>
        )}
      </div>

      {design && (
        <aside className="rms-preview" aria-label="Design preview">
          <div className="rms-preview-head">
            <strong>{student ? `${student.name} · ${cls.name}` : "Preview"}</strong>
            <div className="rms-ds-preview-pick">
              {previewNames.length > 1 && (
                <select className="rms-input" aria-label="Class to preview" value={previewName} onChange={(e) => { setPreviewClass(e.target.value); setStudentIdx(0); }}>
                  {previewNames.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              )}
              <button type="button" className="rms-button small quiet" disabled={cls.students.length < 2} onClick={() => setStudentIdx((i) => (i + 1) % cls.students.length)}>
                Next student
              </button>
            </div>
          </div>
          {!batchClasses.some((c) => c.name === cls.name) && <small className="rms-ds-hint">Sample scores: open a batch with this class to preview a real student.</small>}
          <div className="rms-preview-frame">{url && <iframe title="Report card preview" src={`${url}#toolbar=0&view=FitH`} />}</div>
        </aside>
      )}
    </div>
  );
}

// ── A tick list with editable labels and up/down ordering ─────────────────────

interface Item {
  key: string;
  label: string;
  sub?: string;
}

function OrderedPicker(p: { all: Item[]; chosen: Item[]; onChange: (list: Item[]) => void; withSub?: boolean; fixedLabel?: (key: string) => boolean }) {
  const chosenKeys = new Set(p.chosen.map((c) => c.key));
  const rest = p.all.filter((a) => !chosenKeys.has(a.key));
  const move = (i: number, by: number) => {
    const next = [...p.chosen];
    const [item] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + by)), 0, item);
    p.onChange(next);
  };
  const name = (key: string) => p.all.find((a) => a.key === key)?.label ?? key;
  return (
    <div className="rms-ds-rows">
      {p.chosen.map((c, i) => (
        <div key={c.key} className="rms-ds-row">
          <label className="rms-check rms-ds-what">
            <input type="checkbox" checked onChange={() => p.onChange(p.chosen.filter((x) => x.key !== c.key))} />
            {name(c.key)}
          </label>
          {p.fixedLabel?.(c.key) ? (
            <small className="rms-ds-hint">Headings set above</small>
          ) : (
            <>
              <input className="rms-input" aria-label={`${name(c.key)} label`} value={c.label} onChange={(e) => p.onChange(p.chosen.map((x) => (x.key === c.key ? { ...x, label: e.target.value } : x)))} />
              {p.withSub && (
                <input
                  className="rms-input"
                  aria-label={`${name(c.key)} second line`}
                  placeholder="Second line"
                  value={c.sub ?? ""}
                  onChange={(e) => p.onChange(p.chosen.map((x) => (x.key === c.key ? { ...x, sub: e.target.value } : x)))}
                />
              )}
            </>
          )}
          <button type="button" className="rms-button small quiet" aria-label={`Move ${name(c.key)} up`} disabled={i === 0} onClick={() => move(i, -1)}>
            <ArrowUp size={14} aria-hidden />
          </button>
          <button type="button" className="rms-button small quiet" aria-label={`Move ${name(c.key)} down`} disabled={i === p.chosen.length - 1} onClick={() => move(i, 1)}>
            <ArrowDown size={14} aria-hidden />
          </button>
        </div>
      ))}
      {rest.map((a) => (
        <div key={a.key} className="rms-ds-row is-off">
          <label className="rms-check rms-ds-what">
            <input type="checkbox" checked={false} onChange={() => p.onChange([...p.chosen, { key: a.key, label: a.key === "scores" ? "" : a.label }])} />
            {a.label}
          </label>
        </div>
      ))}
    </div>
  );
}

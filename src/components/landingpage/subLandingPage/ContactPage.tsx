"use client";

import { useRef, useState } from "react";
import SiteLayout from "../home/SiteLayout";
import { pen } from "../home/hands";

const PHONE = "2348148876125";
const EMAIL = "paralearn.io@gmail.com";
const ROLES = ["proprietor", "principal", "head teacher", "teacher", "IT admin", "parent"];
const SIZES = ["fewer than 100", "100 to 500", "more than 500"];

type Field = "name" | "school" | "message";
type Errors = Partial<Record<Field, string>>;

/**
 * A letter, not a form. There is no inquiry endpoint, so the note is handed to
 * the visitor's own WhatsApp or email, where they can see that it was sent.
 */
export default function ContactPage() {
  const [note, setNote] = useState({ name: "", role: ROLES[1], school: "", size: SIZES[1], message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [opened, setOpened] = useState("");
  const form = useRef<HTMLFormElement>(null);

  const article = /^[aeiou]/i.test(note.role) ? "an" : "a";

  const set = (key: keyof typeof note) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setNote({ ...note, [key]: e.target.value });
    setErrors({ ...errors, [key]: undefined });
    setOpened("");
  };

  const send = (via: "WhatsApp" | "email") => {
    const missing: Errors = {};
    if (!note.name.trim()) missing.name = "Add your name.";
    if (!note.school.trim()) missing.school = "Add your school’s name.";
    if (!note.message.trim()) missing.message = "Tell us what you need.";
    setErrors(missing);
    const first = Object.keys(missing)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const text = `Dear ParaLearn,\n\nMy name is ${note.name.trim()}. I am ${article} ${note.role} at ${note.school.trim()}, a school with ${note.size} students.\n\n${note.message.trim()}`;
    if (via === "WhatsApp") window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    else window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Note from ${note.school.trim()}`)}&body=${encodeURIComponent(text)}`;
    setOpened(via);
  };

  const wide = (value: string, empty: number) => ({ "--ch": Math.min(30, Math.max(empty, value.length + 1)) }) as React.CSSProperties;
  const line = (key: "name" | "school", label: string, empty: number, auto: string) => (
    <input name={key} type="text" aria-label={label} autoComplete={auto} maxLength={100} value={note[key]} onChange={set(key)}
      style={wide(note[key], empty)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? "pl-note-errors" : undefined} />
  );
  const problems = Object.values(errors).filter(Boolean);

  return (
    <SiteLayout>
      <section className="pl-contact">
        <div className="pl-contact-side">
          <h1>Write us a note.</h1>
          <p className="pl-lead">Fill in the blanks. It opens in your own WhatsApp or email, ready to send.</p>
          <dl>
            <div><dt>WhatsApp or call</dt><dd><a href={`https://wa.me/${PHONE}`} target="_blank" rel="noopener noreferrer">+234 814 887 6125</a> <a href={`tel:+${PHONE}`}>Call</a></dd></div>
            <div><dt>Email</dt><dd><a href={`mailto:${EMAIL}`}>{EMAIL}</a></dd></div>
            <div><dt>Office</dt><dd>Port Harcourt, Rivers State. Visits by appointment.</dd></div>
          </dl>
        </div>

        <form ref={form} className="pl-note" noValidate onSubmit={(e) => { e.preventDefault(); send("WhatsApp"); }}
          style={{ "--pen": pen.style.fontFamily } as React.CSSProperties}>
          <p>Dear ParaLearn,</p>
          <p>
            My name is {line("name", "Your name", 13, "name")}. I am {article}{" "}
            <select name="role" aria-label="Your role" value={note.role} onChange={set("role")} style={wide(note.role, 9)}>
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>{" "}
            at {line("school", "Your school’s name", 18, "organization")}, a school with{" "}
            <select name="size" aria-label="Number of students" value={note.size} onChange={set("size")} style={wide(note.size, 9)}>
              {SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>{" "}
            students.
          </p>
          <label htmlFor="pl-message">What I need is:</label>
          <textarea id="pl-message" name="message" rows={4} maxLength={1000} value={note.message} onChange={set("message")}
            aria-invalid={!!errors.message} aria-describedby={errors.message ? "pl-note-errors" : undefined} />
          <div className="pl-note-foot">
            <button type="submit" className="pl-button">Send on WhatsApp</button>
            <button type="button" className="pl-link" onClick={() => send("email")}>Send by email</button>
          </div>
          <p id="pl-note-errors" className="pl-note-say" role="status" data-bad={problems.length ? "" : undefined}>
            {problems.length ? problems.join(" ") : opened ? `Your note is waiting in ${opened}. Press send there and it reaches us.` : ""}
          </p>
        </form>
      </section>
    </SiteLayout>
  );
}

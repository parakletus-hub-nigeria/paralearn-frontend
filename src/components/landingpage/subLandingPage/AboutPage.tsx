import SiteLayout from "../home/SiteLayout";
import TallyField from "../home/TallyField";
import ClaimSchool from "../home/ClaimSchool";

const VALUES = [
  ["Integrity", "A grade is a promise.", "It says a student earned it. An adding mistake breaks that promise as surely as cheating does, so we guard against both."],
  ["Simplicity", "No manual.", "If a teacher needs instructions to use a screen, the screen is wrong and we fix it."],
  ["Transparency", "Nobody waits to be told.", "As soon as a school publishes a result, the student and the parent can open it."],
] as const;

export default function AboutPage() {
  return (
    <SiteLayout>
      <TallyField>
        <h1><span data-pl-clear="">Education should be about teaching, not tallying.</span></h1>
      </TallyField>

      <section className="pl-why">
        <h2>We kept seeing the same last week of term.</h2>
        <div>
          <p>
            Good schools. Principals with real plans for them, teachers who care about the children in front of them. And
            all of them stuck in the staff room, adding up scores, checking each other’s adding, and racing the closing
            date.
          </p>
          <p>
            None of that is teaching. So we built ParaLearn to do the adding, keep the records safe and get the report
            cards out. The office gets its peace back, and teachers get their weekends.
          </p>
          <p>We work from Port Harcourt, and we build for schools like the ones around us.</p>
        </div>
      </section>

      <section className="pl-values">
        <h2 className="pl-sr">What we hold to</h2>
        {VALUES.map(([name, line, text]) => (
          <div key={name}>
            <span>{name}</span>
            <h3>{line}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>

      <ClaimSchool />
    </SiteLayout>
  );
}

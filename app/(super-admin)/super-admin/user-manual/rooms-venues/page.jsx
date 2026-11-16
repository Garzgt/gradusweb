import { ArticleHero, Callout, Pager, Step, StepList } from "../components/ManualBits";
import styles from "../page.module.css";

export default function RoomsVenuesManualPage() {
  return (
    <>
      <ArticleHero
        kicker="5 — Setup"
        title="Rooms and Venues"
        lede="Every physical (or off-campus) space a class can be held in. The generator matches a subject's required room type against this list automatically."
      />

      <div className={styles.articleBody}>
        <h2>Creating a venue</h2>
        <StepList>
          <Step n={1}>Go to <strong>Rooms and Venues</strong> and click <strong>Add Venue</strong>.</Step>
          <Step n={2}>
            Give it a name, and pick its type (lecture room, lab, open area for PE, or off-campus for OJT). Some
            subject types match only certain venue types automatically.
          </Step>
          <Step n={3}>Save. An inactive venue is simply skipped by the generator, as if it did not exist.</Step>
        </StepList>

        <h2>Allowed Programs</h2>
        <p>
          Some rooms should only ever be used by certain departments — a dedicated BSHM kitchen, for example.
          Each venue has its own Allowed Programs list, scoped per term (so this can change from one semester to
          the next), and the generator will never place an unrelated department&apos;s class into a room that
          restricts it out.
        </p>
        <Callout type="tip">
          Leaving a venue&apos;s Allowed Programs empty means it is open to every department — this is the normal
          case for most lecture rooms and the library. Only set a restriction on rooms that genuinely need one.
        </Callout>

        <h2>Preferred rooms</h2>
        <p>
          A subject assignment (set on Teachers &gt; Subject Assignments) can name a preferred venue for that
          specific teacher and subject. The generator tries to honor it directly — it reserves that room ahead of
          time for whoever prefers it, rather than only checking at the very end whether it happens to still be
          free, which is why a preferred room is usually actually honored rather than lost to whichever class
          grabs it first.
        </p>
      </div>

      <Pager currentHref="/super-admin/user-manual/rooms-venues" />
    </>
  );
}

import SiteLayout from "../home/SiteLayout";
import Jobs from "../home/product/Jobs";
import MarkStory from "../home/product/MarkStory";

export default function ProductPage() {
  return (
    <SiteLayout>
      <MarkStory />
      <Jobs />
    </SiteLayout>
  );
}

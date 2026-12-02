import { HomeFeaturedCarousel } from "@/app/components/home-featured-carousel";
import { HomePodcastSection } from "@/app/components/home-podcast-section";
import {
  getPopularVideos,
  getNewlyAddedVideos,
} from "@/lib/server/popular-videos";
import { getHomePodcastGroups } from "@/lib/server/podcasts";

// No filter sidebar here (only the portal home has filters) — same outer layout as
// UserPortalShell without it.
export default async function UserPortalLibraryPage() {
  const [popularVideos, newlyAddedVideos, podcastGroups] = await Promise.all([
    getPopularVideos(),
    getNewlyAddedVideos(),
    getHomePodcastGroups(),
  ]);

  return (
    <div className="flex min-h-0 flex-1 overflow-x-clip bg-black">
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex min-h-0 flex-1 flex-col bg-black font-sans text-white">
          <HomeFeaturedCarousel
            items={popularVideos}
            newlyAddedItems={newlyAddedVideos}
            heading="Playbook of Burma"
            variant="embedded"
            showSeeAll={false}
            detailBasePath="/user-portal/click-video-detail"
          />
          <HomePodcastSection groups={podcastGroups} variant="embedded" withPlayer />
        </main>
      </div>
    </div>
  );
}

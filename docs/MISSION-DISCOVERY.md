# Mission discovery audit

## Baseline before the Part 6 merge

The public robots file allows the mission pages and advertises the sitemap.
The sitemap returned 46 URLs at the time of inspection. They included the
directory, six English mission records and one published Hindi translation
for Mars Sample Return. The directory and the Chandrayaan-4 page returned
HTTP 200, with canonical links and Open Graph metadata. The public directory
linked to all six records in the HTML.

These checks establish crawlability. Search Console and traffic data were
unavailable, so indexing, search demand, impressions and rankings remain
unverified.

The current six records have no populated editorial review data. In
particular, the catalogue still has an upcoming Artemis III date that has
passed. Treat its date, status, description and mission objectives as
priorities for primary-source review. The new guides suppress unreviewed
launch dates. Existing mission records retain the editorial warnings from
Parts 2 and 5.

## What the new pages offer

| Reader question | Entry point |
| --- | --- |
| How does a lunar sample come home? | `/missions/agency/isro` |
| How do NASA spacecraft study distant worlds? | `/missions/agency/nasa` |
| Where do lunar missions land? | `/missions/destination/moon` |
| How do scientists use Martian samples? | `/missions/destination/mars` |
| How do flybys map Europa? | `/missions/destination/jupiter` |
| What makes a sample return from Mars different from one from the Moon? | `/missions/compare/chandrayaan-4-vs-mars-sample-return` |
| How do probes and telescopes differ? | `/missions/compare/europa-clipper-vs-jwst` |
| Which launches have a current, reviewed target? | `/missions/upcoming` |

The destination guides focus on the mission hardware and objectives. The
existing Explore topic hubs collect articles, learning resources and tools.
The two link to one another when matching missions exist.

## Guide publishing and first release

1. Merge and deploy through the existing [database workflow](database-deploy.md).
   The single new change creates `public.mission_guides`. The runner enables
   row-level security and revokes access from PUBLIC, anon and authenticated.
   Verify the deployment job and the server's service-role access. The site
   needs `SUPABASE_SERVICE_ROLE_KEY` on the server for published guide reads
   and admin operations. Never expose that key in a browser.
2. Sign in as an active admin and open `/admin/mission-guides`. Check the
   original copy in `modules/admin/services/initialMissionGuides.ts` before
   choosing **Import and publish**. This publishes the eight Part 6 guides
   in one batch, skipping any existing URL. It preserves drafts and
   withdrawn records. This is a separate, explicit content operation because
   the deployment runner accepts only schema changes. No SQL paste is needed.
3. Open a guide or choose **New guide**. Agency and destination choices come
   from the catalogue. For comparisons, select two different missions in
   display order. The first save fixes the subject and URL. Create another
   guide for a different subject. Feature a guide to move it ahead of
   unfeatured guides in relevant lists.
4. Save a draft, send it for review, then check the facts, links, FAQ and
   search appearance. Publish the reviewed revision or return it to draft.
   Active admins can perform each step. Saving edits keeps the previous
   published copy live. Simultaneous changes to the same revision are
   rejected. Copy any unsaved text before reloading after a conflict.
5. **Unpublish** withdraws the public page, links and sitemap entry and
   retains the draft. Withdrawing the upcoming guide also hides its generated
   year pages. Republish through review. Public routes read only published
   snapshots, never the import file. The original mission directory and
   detail pages still work while the new table is unavailable or empty.

The page title and introduction supply default search text. Editors can
override both. Guide FAQs are editorial, while individual mission FAQs and
yearly schedule summaries still derive from mission data. A publish,
withdrawal or import invalidates the public guide cache, Explore topic pages
and sitemap. Website updates do not guarantee immediate search engine updates.

## Indexing rules

- Edit agency, destination and comparison copy in the guide library. Check
  sources and update narrative copy when mission plans change. Changing a
  database record updates the mission lists, not the editorial explanation.
- The five checks in `guideQuality` cover context, distinct questions with
  answers, populated records, coverage and distinct linked missions. All five
  must pass for sitemap inclusion. This is an internal completeness check,
  not verification of a scientific claim or a prediction of search rank.
- A comparison requires both named records in the curated order. Unknown
  paths and empty groups return 404. A valid page that falls short of the
  checks is excluded from the sitemap and marked `noindex, follow`.
- The upcoming guide lists prelaunch records without known launch outcomes.
  Year pages require a current source review and an unexpired confirmed day,
  estimated day, target month or target year. A single reviewed mission makes
  a year browsable. Two are required for indexing. No year currently qualifies.
- Interactive searches, filters and temporary comparisons retain their
  shareable URLs. They use the directory canonical and request no indexing.
  The English guides have their own canonical URLs. Published Hindi detail
  pages retain reciprocal language links. English fallback pages remain
  excluded from indexing on Hindi paths.
- FAQs are visible native disclosure elements. Their text also supplies the
  structured data. Search engines decide how to display results.

## Release checks

1. Run the test suite and production build. Verify the guides linked from
   `/missions#guides` appear once in the sitemap when eligible.
2. Inspect the rendered HTML, canonical and 1200 × 630 share image for each
   guide. Verify the mission links and question text against the JSON-LD.
3. After the owner merges and deploys, inspect representative guide URLs in
   Search Console and check the sitemap for crawl errors. Compare subsequent
   28-day periods for impressions, clicks, click-through rate and the queries
   leading to each guide. Review the evidence before adding more pages.

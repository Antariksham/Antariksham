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
   Two changes create `public.mission_guides` and `public.mission_events`.
   On both tables the runner enables row-level security and revokes access
   from PUBLIC, anon and authenticated.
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

## Sharing and distribution

- Use **Share** on a mission, guide or open comparison. Readers can copy
  the clean public link, use a supported device share menu or open a share
  composer. No message is posted automatically. Section links and filtered
  explorer links remain available separately.
- Select **Landscape** for a 1200 × 630 PNG or **Story** for a 1080 × 1920 PNG.
  The download reuses the displayed image. The locally generated QR code
  points to the public site, including when the image is generated in a preview
  environment. Test the linked page after deployment before distributing it.
- The `/og/mission` handler resolves catalogue records, published guides or
  the exact comparison selection. It never accepts an arbitrary headline,
  remote image or QR destination. Cards show an original orbital illustration
  and omit schedule fields. The Latin-only image font uses the English
  catalogue name for Hindi profiles. The QR code and sharing links still
  open the published Hindi edition. A missing translation uses the English
  canonical.
- The comparison link keeps the order of two to four selected missions,
  omits unrelated filters and opens the comparison. Its social preview names
  the selected missions. Its canonical remains `/missions` with `noindex`.
- Publish a guide with the featured checkbox enabled to make it eligible
  for the homepage. The homepage shows at most three featured, indexable
  guides in path order. It hides the section when there are none.
- The directory links to `/missions/feed.xml`. The directory and guide pages
  advertise the feed for RSS readers. Items use stable URLs, the published
  introduction and the publication time. The latest 30 indexable editorial
  guides are included. Generated years stay out of the feed and homepage.
- Editing a draft leaves the live entries unchanged. Publishing or withdrawing
  updates the feed and homepage. Readers and social platforms may retain
  downloaded copies or cache older previews.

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

## Measuring acquisition

Open **Analytics → Missions** at `/admin/analytics`. Choose 24 hours,
7 days, 30 days, 12 months or a custom range. Calendar dates include the
last selected day in UTC. The article report stays separate.

- An external arrival is one recorded page view attributed to search,
  social, email, RSS or a referring site. The browser classifies the
  referring host locally. A recognized `utm_medium` of `organic`, `social`,
  `email` or `rss` supplies the channel for tagged inbound links.
  Direct or unknown traffic includes visits with a missing referrer.
  On-site navigation is reported separately. Views can include repeat
  visits. The numbers do not identify first-time visitors.
- Start with pages that bring in readers from search. Compare their mission
  link clicks with other guides to see which ones encourage further reading.
  Each click counts independently. An RSS click does not prove subscription,
  and a sharing action does not prove someone published a post.
- The report ranks 12 pages by external arrivals, then views. It pages through
  the newest 20,000 events in the period, with a warning when the period is
  truncated. Select a shorter period in that case. Search Console remains
  the source for impressions, ranking, queries and search click-through rate.
- Collection starts after a mission page becomes visible. The browser omits
  cookies and the referrer header on the event request. The server accepts
  only recognized actions, channels and public paths. Filters and interactive
  comparisons use `/missions`. The private table stores one random ID per
  event, a server timestamp, path, action and channel. No visitor ID, session
  ID, IP address, search text, campaign value or raw referrer is stored there.
- Collection skips development and Vercel previews. Set
  `MISSION_ANALYTICS_DISABLED=1` in other staging environments or to pause
  recording while retaining historical reports. A production-mode local
  server with a live service key can write real events. Use disposable
  credentials for tests. Do Not Track, Global Privacy Control, missing
  JavaScript, blocked requests and known crawlers can reduce measured views.
  Client events can be simulated, so check unusual spikes against independent
  reports. The reporting cap does not delete rows. Monitor storage as traffic
  grows and review data retention before expanding collection.
- If the report says storage is unavailable, check the database deployment
  and service-role connection. A missing table leaves public pages usable.
  Browser roles have no direct table access.

## Performance checks

The catalogue, successful mission lookups, translated related names and
related stories use a 120-second revalidation interval. Mission, translation
and agency writes invalidate the mission cache. Article edits invalidate
the related stories. The profile recomputes review state and schedules on
each request. The directory limits spacecraft fields to the comparison
table. Sharing tools load when the dialog opens.

For a repeatable local check, run a production build with the same public
database settings before and after a change. Warm each URL once, then
time five complete HTTP responses and compare their medians. Also check
the uncompressed catalogue response, first-load scripts and layout shifts
on mobile. Check real user performance after deployment because local
timings exclude real network and device conditions.

### Part 8 local measurements

Both builds used anonymous read access to the same six public records without
a service key. The five warm requests followed one initial request to each
route on the local Next.js production server.

| Measurement | Part 7 | Part 8 |
| --- | ---: | ---: |
| Median warm directory response | 54 ms | 50 ms |
| Median warm Chandrayaan-4 response | 1,194 ms | 52 ms |
| First Chandrayaan-4 response, one sample | 1,312 ms | 1,371 ms |
| Explorer JSON before compression | 8,415 bytes | 7,263 bytes |
| Explorer JSON with gzip | 2,320 bytes | 2,219 bytes |

The profile benefits from repeat requests while the cache is populated.
The initial profile request still waits for database reads. Measure field
performance with images, guides and analytics enabled after deployment.

## Release checks

1. Run the test suite and production build. Verify the guides linked from
   `/missions#guides` appear once in the sitemap when eligible.
2. Inspect the rendered HTML, canonical and 1200 × 630 share image for each
   guide. Verify the mission links and question text against the JSON-LD.
3. Check the feed XML and test a guide publish and withdrawal in a disposable
   environment. Scan a downloaded image, check the device sharing fallback
   and use Escape inside a comparison to verify focus returns to the trigger.
4. In an isolated production build, open a tagged guide, follow a profile
   link and open the sharing menu. Under **Analytics → Missions**, check for
   one external arrival, one on-site profile view, one guide-to-profile click
   and one share menu open. Verify that changing filters adds no extra views,
   opt-outs send nothing, non-admins cannot load the report and article totals
   stay unchanged.
5. After the owner merges and deploys, inspect representative guide URLs in
   Search Console and check the sitemap for crawl errors. Compare subsequent
   28-day periods for impressions, clicks, click-through rate and the queries
   leading to each guide. Review the evidence before adding more pages.

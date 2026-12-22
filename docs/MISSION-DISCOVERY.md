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

## Indexing rules

- Author agency, destination and comparison copy in `guideContent.ts`. Check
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

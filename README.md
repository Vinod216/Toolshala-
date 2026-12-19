# ToolShala

ToolShala is a modern multi-page website for Indian students, freshers, freelancers, and young creators.

Tagline: **AI Tools, Career Help, Opportunities & Templates**

## Tech Stack

- HTML
- Tailwind CSS (CDN in pages)
- Vanilla JavaScript

## Pages

- `index.html`
- `tools.html`
- `opportunities.html`
- `career.html`
- `templates.html`
- `about.html`
- `contact.html`

## Project Structure

- `styles.css`: shared design system (buttons, cards, hero gradients, logo styling, animation utilities)
- `script.js`: UI behavior + reusable render/filter utilities + tool generators
- `data/content.js`: structured content collections for tools, opportunities, templates, testimonials, and career guides
- `data/articles.js`: SEO guide architecture data (25 metadata-first article entries)
- `data/tool-definitions.js`: metadata + input schema for all working tools
- `tools-engine.js`: reusable tool runtime (form rendering, validation, loading, output, copy)
- `tool.html`: reusable tool detail page (`tool.html?tool=<tool-id>`)
- `guides.html`: listing page for SEO guide topics
- `guide.html`: reusable guide detail template powered by `slug` query param
- `data.js`: legacy compatibility adapter mapped from `data/content.js`

## Refactor Notes

- Content and UI are now separated through `ToolShalaContent.collections.*` plus shared render functions.
- Repeated listing patterns use reusable helpers in `script.js`:
  - `renderCollection(...)`
  - `createDataAttributes(...)`
  - `resolveToolLink(...)`
  - `resolveOpportunityLink(...)`
- Page filters are configured through a single `filterConfigs` array so adding a new filterable page is config-first.
- Legacy `ToolShalaData` is generated from `ToolShalaContent`, avoiding duplicate data maintenance.
- Working tools now use a config-driven architecture from `data/tool-definitions.js` so adding a new tool only requires:
  - one new tool object (metadata + field schema)
  - one generator function in `tools-engine.js`

## Requirements

- Node.js 18+ (recommended: latest LTS)
- npm 9+

## Setup Instructions

1. Clone or download this project.
2. Install dependencies:
   `npm install`
3. Start local development server:
   `npm run dev`
4. Open the URL shown in terminal (usually `http://localhost:5173`).
5. Build production bundle:
   `npm run build`
6. Preview the production build locally:
   `npm run preview`


## AI Generation API Configuration

`POST /api/generate` is served by `netlify/functions/generate.js`. Configure at least one text-generation provider in production:

- `NVIDIA_API_KEY` for NVIDIA NIM chat completions. Optional: `NVIDIA_MODEL` (defaults to `openai/gpt-oss-20b`).
- `OPENAI_API_KEY` as a fallback/alternative provider. Optional: `OPENAI_MODEL` (defaults to `gpt-4.1-mini`).
- Optional `AI_PROVIDER` can be set to `nvidia` or `openai` to choose the first provider attempted when both keys are present.

The function returns JSON errors for invalid requests, missing provider configuration, provider authentication failures, provider outages, and timeouts instead of crashing into a platform `502`.

## Quick Troubleshooting

- If styles look broken, hard refresh the browser to clear cached CSS.
- If a tool page does not render, verify the URL uses a valid tool id:
  `tool.html?tool=<tool-id>`.
- If guide pages are blank, check the slug parameter format:
  `guide.html?slug=<article-slug>`.

## Dynamic-Ready Data Architecture

Primary content source:

- `window.ToolShalaContent.collections.tools`
- `window.ToolShalaContent.collections.opportunities`
- `window.ToolShalaContent.collections.templates`
- `window.ToolShalaContent.collections.testimonials`
- `window.ToolShalaContent.collections.careerGuides`

Each content item now supports scaling fields such as:

- `id`
- `slug`
- `featured`
- `publishedAt`
- `tags`
- page-specific fields like `category`, `eligibility`, `mode`, `downloads`, `url`

This makes content portable to APIs/CMS later with minimal UI rewrite.

## Future: Convert Static Site to Dynamic Product

1. Expand the current JS-rendered card approach to all remaining static sections.
2. Move content to a backend collection schema that mirrors `ToolShalaContent.collections.*`.
3. Add a lightweight backend (Node.js + Express or serverless functions) with CRUD APIs for each collection.
4. Use a database (PostgreSQL, MongoDB, or Supabase) for persistent records and publishing workflows.
5. Create an admin dashboard for draft/publish, featured toggle, category tags, and slug editing.
6. Add authentication for admin and optional user features (bookmarks, saved templates).
7. Add API-driven search, filtering, sorting, and pagination based on `tags`, `category`, and `publishedAt`.
8. Integrate newsletter provider (ConvertKit, Mailchimp, or Brevo) for production lead capture.
9. Add analytics (GA4 or Plausible) to track top-performing content by `id` and `slug`.
10. Add caching/CDN and image optimization for faster pan-India performance.
11. Optionally migrate UI to component-based React pages once content/admin complexity grows.

## CMS/Admin Integration Notes

Suggested collection mapping:

- `tools`: `id`, `slug`, `title`, `category`, `description`, `featured`, `publishedAt`, `tags`, `url`
- `opportunities`: `id`, `slug`, `title`, `category`, `eligibility`, `deadline`, `mode`, `description`, `badge`, `featured`, `applyLink`
- `templates`: `id`, `slug`, `title`, `category`, `preview`, `content`, `downloads`, `featured`, `publishedAt`
- `testimonials`: `id`, `name`, `role`, `location`, `quote`, `publishedAt`, `featured`
- `careerGuides`: `id`, `slug`, `title`, `excerpt`, `audience`, `category`, `publishedAt`, `featured`, `url`

Because cards are now rendered from structured arrays in `script.js`, replacing `data/content.js` with API responses is straightforward.

## SEO Content Architecture (Metadata-First)

ToolShala now includes a scalable SEO guide architecture without full article bodies yet.

- Collection source: `window.ToolShalaArticleContent.collections.seoGuides`
- Total initial topics: 25
- Required fields per entry:
  - `id`, `title`, `slug`
  - `primaryKeyword`, `searchIntent`
  - `metaTitle`, `metaDescription`
  - `shortExcerpt`, `category`
  - `ctaText`, `relatedLinks`
  - `featuredImageAlt`, `status`
  - `publishDate`, `readingTime`, `author`, `featured`

### Routing Strategy

- Listing page: `guides.html`
- Preferred detail URLs: `/guides/<slug>.html`, `/tools/<id>.html`, and `/mock-test/<category-slug>/<exam-slug>.html`.
- Legacy query links still render and point to their matching static canonical. The sitemap lists actual static HTML files, not the legacy query routes.

- An exam can appear in several category listings, but its primary category in `data/mock-test-categories.js` determines its one canonical URL. Keep the existing Teaching Exams and Rajasthan Govt Exams URLs stable.
- The old shared `/mock-test/exams/<slug>.html` URLs redirect to the primary category page: Netlify serves 301s and the GitHub Pages build supplies static forwarding pages outside the sitemap. Do not add content under the old path.

After updating the registries, run `node scripts/prerender-seo.mjs` (or use `--exams-only` for just exam hubs) followed by `npm run sitemap` and commit the generated files. Hand-edited category hubs without the generated-file marker are preserved. Numbered links 1–10 are set up in advance. Add a real paper next to its exam hub as `<slug>-mock-test-<number>.html`, or `kvs-prt-mock-test-<number>.html` / `dsssb-prt-mock-test-<number>.html`. A link can return 404 until that file is published. Run `npm run sitemap` after adding actual papers; do not add missing paper URLs to the sitemap. Rajasthan exam cards use the mock runner’s JSON settings for published papers and cite a separate official recruitment scheme. Run `node scripts/prepare-site.mjs --sync-rajasthan-cards` after refreshing the sitemap to check in the updated HTML for branch-based GitHub Pages.

### Listing and Related Logic

- Homepage career preview can be hydrated from `seoGuides` via `#homeCareerGuidesGrid`.
- Career hub featured guides can be hydrated from `seoGuides` via `#careerGuidesGrid`.
- Guides listing page supports:
  - featured topic block (`#featuredSeoGuidesGrid`)
  - full topic grid (`#seoGuidesGrid`)
- Guide detail page supports related topics (`#relatedGuidesGrid`) via category/keyword/link scoring.

### How to Add Full Articles Later

1. Keep metadata in `data/articles.js` as the source of truth.
2. Add long-form fields progressively (for example: `sections`, `faq`, `toc`, `authorBio`, `lastUpdated`).
3. Update `renderSeoGuideDetail()` to render full sections below the existing placeholder block.
4. Keep slug stable once published to protect SEO URLs.
5. Add article-level FAQ schema only when matching visible content is added.
6. Optionally move article body to CMS/API while retaining this metadata contract.

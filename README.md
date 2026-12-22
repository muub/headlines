# Headlines

A news page styled like an old broadsheet. It gathers current headlines from ten outlets, puts the most widely covered story on the front page, and links every story to its original source.

Clickbait titles are rewritten as plain, informative headlines by Claude, with the outlet's original wording shown underneath.

## Getting started

You'll need Node.js 20.9 or later and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

Then open <http://localhost:3000>. You need an internet connection to load the feeds.

Rewriting headlines needs access to the [Claude API](https://platform.claude.com):

```sh
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

For a deployment, set `ANTHROPIC_API_KEY` in the host's environment variables. Without credentials the site still works and shows the original titles.

For a production build, run `pnpm build`, then `pnpm start`. The build skips type errors (`ignoreBuildErrors` in `next.config.mjs`), so check types separately with `pnpm exec tsc --noEmit`.

## Tests

```sh
pnpm test
```

The tests cover feed parsing, story ranking, headline rewriting and the fallback to original titles. The feeds and the Claude API are faked, so they need no network or credentials, and they don't judge how good real rewrites are.

## How it works

Feeds and ranking are in [`lib/news.ts`](lib/news.ts), and rewriting is in [`lib/rewrite.ts`](lib/rewrite.ts):

1. **Fetch.** RSS feeds are fetched on the server and cached for ten minutes. If a feed fails, its column shows a notice and the rest of the page still loads.
2. **Group.** Headlines that share enough keywords are treated as the same story. This is a simple word-overlap check, so it sometimes misses a match or makes a wrong one.
3. **Pick the front page.** Stories are ranked mainly by how many outlets carry them, with a small boost for recent ones. The front-page story needs a photo, taken from the feed or from the article page's preview image.
4. **List the rest.** Each outlet gets a column with its five latest remaining headlines.
5. **Rewrite.** Claude rewrites the titles that tease or withhold the news, using only the feed's title and summary, and leaves plain ones alone. A rewrite containing a number that isn't in the source is discarded. Each result is cached for a week, so a refresh only sends new headlines. If a request fails, the original titles are shown and it's tried again on the next refresh.

If you change the prompt or `MODEL` in `lib/rewrite.ts`, raise `REWRITE_VERSION` too, so cached headlines are redone.

### Sources

Associated Press, Reuters, The New York Times, NPR, BBC News, PBS NewsHour, ABC News, CBS News, NBC News and Al Jazeera.

AP and Reuters don't offer public RSS feeds, so their headlines come from Google News searches limited to their sites. Those entries have no summaries.

To add an outlet, add an entry to `SOURCES` in `lib/news.ts`:

```ts
{
  id: 'example',
  name: 'Example News',
  homepage: 'https://example.com',
  feedUrl: 'https://example.com/rss.xml',
}
```

The parser expects RSS `<item>` elements; Atom feeds aren't supported. The desktop grid has five columns, so multiples of five fill it evenly.

## Project layout

| Path | Contents |
| --- | --- |
| `app/` | Page, layout, fonts and global styles |
| `components/wire.tsx` | Live news section and outlet columns |
| `components/front-page-story.tsx` | Featured story |
| `components/` (other files) | Masthead, intro and footer |
| `lib/news.ts` | Sources, feed parsing and story ranking |
| `lib/rewrite.ts` | Headline rewriting with Claude |
| `tests/` | Test suite (Vitest) |

Built with Next.js 16, React 19, Tailwind CSS 4, TypeScript and the Anthropic SDK. The project was started in [v0](https://v0.app) and uses Vercel Analytics in production.

## Credits

Made by [Matthew Boatman](https://github.com/muub). Headlines, summaries and photos belong to their respective publishers.

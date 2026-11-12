// Every page's title and description, for link previews (SiteLinkPreview). Prerendered; a few
// kilobytes where the search index is most of a megabyte.
import { siteOutline } from '../utils/outline'

export default defineEventHandler(async (event) =>
  (await siteOutline(event)).flatMap((group) => group.pages.map(({ path, title, description }) => ({ path, title, description: description ?? '' }))),
)

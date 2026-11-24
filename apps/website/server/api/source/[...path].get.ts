// The repository file behind a page and its last change: /api/source/guides/forms.
import { pageSource } from '../../utils/sources'

export default defineEventHandler((event) => pageSource(`/${getRouterParam(event, 'path') ?? ''}`) ?? null)

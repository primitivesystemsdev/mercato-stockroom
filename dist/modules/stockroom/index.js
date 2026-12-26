// Keep the runtime independent of the discovery-only TypeScript file.
import manifest from '../../../package.json' with { type: 'json' }

export const metadata = {
  name: manifest.mercatoModule.id,
  title: manifest.displayName,
  description: manifest.description,
  version: manifest.version,
  author: manifest.author,
  license: manifest.license,
  ejectable: true,
}

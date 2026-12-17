import { readdirSync, statSync } from "fs"
import { join } from "path"

/**
 * Load all the models from the given path
 * @param basePath
 */
export function loadModels(basePath: string) {
  const excludedExtensions = [".ts.map", ".js.map", ".d.ts"]

  let modelsFiles: any[] = []
  try {
    modelsFiles = readdirSync(basePath)
  } catch (e) {
    // The models directory is missing or unreadable: there are no models to load
  }

  return modelsFiles
    .flatMap((file) => {
      if (
        file.startsWith("index.") ||
        excludedExtensions.some((ext) => file.endsWith(ext))
      ) {
        return
      }

      const filePath = join(basePath, file)
      const stats = statSync(filePath)

      if (stats.isFile()) {
        try {
          const required = require(filePath)

          return Object.values(required).filter(
            (resource: any) => !!resource.name
          )
        } catch (e) {
          // The file is not a loadable module: skip it
        }
      }

      return
    })
    .filter(Boolean) as any[]
}
